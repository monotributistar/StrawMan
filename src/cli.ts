import { Command } from "commander";
import { loadPersona, listPersonas } from "./config/loadPersona.js";
import { parseScript } from "./config/ScriptParser.js";
import { F5TTSClient } from "./tts/F5TTSClient.js";
import type { RenderOptions } from "./config/PersonaSchema.js";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve, dirname } from "node:path";

const program = new Command();

program
  .name("strawman")
  .description("Marioneta 3D para contenido de noticias — pipeline texto→TTS→animación→MP4")
  .version("0.1.0");

// Default command: render
program
  .command("render", { isDefault: true })
  .requiredOption("--script <path>", "Path to script.txt")
  .requiredOption("--persona <id>", "Persona ID (matches personas/{id}.json)")
  .option("--output <path>", "Output MP4 path (default: output/{persona}-{timestamp}.mp4)")
  .option("--fps <number>", "Frame rate", "30")
  .option("--resolution <WxH>", "Output resolution", "1920x1080")
  .action(async (options) => {
    const renderOptions: RenderOptions = {
      script: options.script,
      persona: options.persona,
      output: options.output,
      fps: parseInt(options.fps, 10),
      resolution: options.resolution,
    };

    try {
      await render(renderOptions);
      process.exit(0);
    } catch (error) {
      console.error(`\n[ERROR] ${(error as Error).message}`);
      process.exit(1);
    }
  });

program
  .command("check-space")
  .description("Check f5-tts-spanish health")
  .action(async () => {
    const client = new F5TTSClient();
    const health = await client.healthCheck();
    console.log(`f5-tts-spanish status: ${health.status} (${health.stage})`);
    if (health.status === "RUNNING") {
      console.log("✅ Space is running and ready");
      process.exit(0);
    } else {
      console.log("⚠️  Space is not running. It may need to cold-start.");
      process.exit(1);
    }
  });

program
  .command("list-personas")
  .description("List available personas")
  .action(() => {
    const personas = listPersonas();
    if (personas.length === 0) {
      console.log("No personas found in personas/ directory.");
    } else {
      console.log("Available personas:");
      for (const p of personas) {
        console.log(`  - ${p}`);
      }
    }
  });

async function render(options: RenderOptions) {
  console.log(`\n🎭 StrawMan Render`);
  console.log(`   Script:  ${options.script}`);
  console.log(`   Persona: ${options.persona}`);
  console.log(`   FPS:     ${options.fps}`);
  console.log(`   Output:  ${options.output || "auto"}\n`);

  // Phase 1: Load persona + parse script
  console.log("[Phase 1] Loading persona and parsing script...");
  const persona = loadPersona(options.persona);
  const script = parseScript(options.script);
  console.log(`   Persona: ${persona.name} (${persona.role})`);
  console.log(`   Title:   ${script.title}`);
  console.log(`   Text:    ${script.fullText.length} chars\n`);

  // Phase 2: TTS
  console.log("[Phase 2] Generating speech...");
  const tts = new F5TTSClient();
  const audio = await tts.generate(persona.voice.refAudio, script.fullText, {
    speed: persona.voice.speed,
    cfgStrength: persona.voice.cfgStrength,
    nfeSteps: persona.voice.nfeSteps,
    removeSilence: persona.voice.removeSilence,
  });

  // Probe audio duration with ffprobe
  console.log("[Phase 2b] Probing audio duration...");
  let duration: number;
  try {
    const probeOut = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audio.audioPath}"`,
      { encoding: "utf-8" }
    );
    duration = parseFloat(probeOut.trim());
    console.log(`   Duration: ${duration.toFixed(1)}s\n`);
  } catch {
    console.log("   ⚠️  ffprobe failed, estimating duration...");
    duration = script.fullText.length * 0.07; // ~70ms per char
    console.log(`   Estimated: ${duration.toFixed(1)}s\n`);
  }

  // Determine output path
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outputPath = options.output || resolve(process.cwd(), "output", `${options.persona}-${timestamp}.mp4`);

  console.log(`[Phase 3-5] Render + frame capture + encode → ${outputPath}`);
  console.log(`   (Browser render not yet implemented — coming in Fase 1-5)\n`);
  
  console.log(`✅ TTS phase complete. Audio at: ${audio.audioPath}`);
  console.log(`   Duration: ${duration.toFixed(1)}s`);
  console.log(`   Next: Fase 1 — Three.js + VRM engine`);
}

program.parse();
