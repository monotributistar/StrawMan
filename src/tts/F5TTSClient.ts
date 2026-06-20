import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import type { TTSParams, AudioResult } from "../config/PersonaSchema.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "../..");

const SPACE_ID = "monotributistar/f5-tts-spanish";
const BASE_URL = `https://monotributistar-f5-tts-spanish.hf.space/gradio_api`;
const COLD_START_TIMEOUT_S = 120;
const POLL_INTERVAL_MS = 2000;

export class F5TTSClient {
  private hfToken: string;

  constructor(hfToken?: string) {
    this.hfToken = hfToken || process.env.HF_TOKEN || "";
    if (!this.hfToken) {
      throw new Error(
        "HF_TOKEN not found. Set it via environment:\n" +
        "  export HF_TOKEN=hf_...\n" +
        "Or pass it to the constructor: new F5TTSClient(token)"
      );
    }
  }

  async generate(refAudioPath: string, text: string, params: TTSParams): Promise<AudioResult> {
    console.log(`[TTS] Generating speech for ${text.length} chars via ${SPACE_ID}...`);
    
    // Ensure output directory exists
    const outputDir = resolve(PROJECT_ROOT, "output");
    if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });
    
    // Step 1: Upload reference audio
    console.log(`[TTS] Step 1/4: Uploading reference audio...`);
    const refAudioData = readFileSync(refAudioPath);
    const refAudioName = basename(refAudioPath);
    
    const uploadForm = new FormData();
    uploadForm.append("files", new Blob([refAudioData], { type: "audio/wav" }), refAudioName);
    
    const uploadResp = await fetch(`${BASE_URL}/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.hfToken}` },
      body: uploadForm,
    });
    
    if (!uploadResp.ok) {
      if (uploadResp.status === 401) {
        throw new Error("HF_TOKEN invalid or expired (401). Check your token at https://huggingface.co/settings/tokens");
      }
      throw new Error(`Upload failed: ${uploadResp.status} ${uploadResp.statusText}`);
    }
    
    const uploadResult = await uploadResp.json() as string[];
    const serverPath = uploadResult[0];
    console.log(`[TTS] Uploaded to ${serverPath}`);
    
    // Step 2: Call /generate_speech
    console.log(`[TTS] Step 2/4: Calling /generate_speech...`);
    const callResp = await fetch(`${BASE_URL}/call/generate_speech`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.hfToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: [
          { path: serverPath },
          "",              // ref_text (auto-transcribe)
          text,            // gen_text
          params.speed,
          params.cfgStrength,
          params.nfeSteps,
          params.removeSilence,
        ],
      }),
    });
    
    if (!callResp.ok) {
      throw new Error(`generate_speech call failed: ${callResp.status} ${callResp.statusText}`);
    }
    
    const callResult = await callResp.json() as { event_id: string };
    const eventId = callResult.event_id;
    console.log(`[TTS] Event ID: ${eventId}`);
    
    // Step 3: Poll SSE for result
    console.log(`[TTS] Step 3/4: Polling for result (timeout: ${COLD_START_TIMEOUT_S}s)...`);
    const startTime = Date.now();
    let audioPath = "";
    let infoText = "";
    
    while (Date.now() - startTime < COLD_START_TIMEOUT_S * 1000) {
      await sleep(POLL_INTERVAL_MS);
      
      const pollResp = await fetch(`${BASE_URL}/call/generate_speech/${eventId}`, {
        headers: { Authorization: `Bearer ${this.hfToken}` },
      });
      
      const pollText = await pollResp.text();
      
      if (pollText.includes("event: complete")) {
        // Parse SSE to extract data
        for (const line of pollText.split("\n")) {
          if (line.startsWith("data:")) {
            try {
              const data = JSON.parse(line.slice(5).trim());
              if (Array.isArray(data) && data.length >= 2) {
                audioPath = data[0];  // server path to generated audio
                infoText = data[1];   // "Generated: ..."
              }
            } catch {
              // skip malformed data lines
            }
          }
        }
        if (audioPath) break;
      }
      
      if (pollText.includes("event: error")) {
        throw new Error(`TTS generation error: ${pollText.slice(0, 200)}`);
      }
      
      // Progress update every 10s
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      if (elapsed % 10 === 0) {
        console.log(`[TTS] Still waiting... (${elapsed}s elapsed)`);
      }
    }
    
    if (!audioPath) {
      throw new Error(`TTS generation timed out after ${COLD_START_TIMEOUT_S}s. The Space may be cold-starting or overloaded.`);
    }
    
    console.log(`[TTS] Generation complete: ${infoText}`);
    
    // Step 4: Download generated audio
    console.log(`[TTS] Step 4/4: Downloading audio...`);
    const audioUrl = `${BASE_URL}/file=${audioPath}`;
    const downloadResp = await fetch(audioUrl, {
      headers: { Authorization: `Bearer ${this.hfToken}` },
    });
    
    if (!downloadResp.ok) {
      throw new Error(`Audio download failed: ${downloadResp.status}`);
    }
    
    const audioBuffer = Buffer.from(await downloadResp.arrayBuffer());
    const outputPath = resolve(PROJECT_ROOT, "output", "audio.wav");
    writeFileSync(outputPath, audioBuffer);
    
    console.log(`[TTS] Audio saved to ${outputPath} (${audioBuffer.length} bytes)`);
    
    return {
      audioPath: outputPath,
      duration: 0,  // Will be filled by ffprobe later
      info: infoText,
    };
  }

  async healthCheck(): Promise<{ status: string; stage: string }> {
    try {
      const resp = await fetch(
        `https://huggingface.co/api/spaces/${SPACE_ID}`,
        { headers: { Authorization: `Bearer ${this.hfToken}` } }
      );
      const data = await resp.json() as any;
      return {
        status: data?.runtime?.stage || "unknown",
        stage: data?.sdk || "unknown",
      };
    } catch (e) {
      return { status: "unreachable", stage: "unknown" };
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
