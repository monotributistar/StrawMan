import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { PersonaConfig } from "./PersonaSchema.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "../..");

export function loadPersona(personaId: string): PersonaConfig {
  const personaPath = resolve(PROJECT_ROOT, "personas", `${personaId}.json`);
  
  if (!existsSync(personaPath)) {
    const available = listPersonas();
    throw new Error(
      `Persona "${personaId}" not found at ${personaPath}\n` +
      `Available personas: ${available.join(", ") || "(none)"}`
    );
  }

  const raw = JSON.parse(readFileSync(personaPath, "utf-8")) as PersonaConfig;
  
  // Validate required fields
  const required = ["id", "name", "role", "vrm", "texture", "palette", "typography", "voice", "animations", "overlay"];
  for (const field of required) {
    if (!(field in raw)) {
      throw new Error(`Persona "${personaId}" missing required field: ${field}`);
    }
  }

  // Resolve relative paths to absolute
  raw.vrm = resolve(PROJECT_ROOT, raw.vrm);
  raw.texture = resolve(PROJECT_ROOT, raw.texture);
  raw.voice.refAudio = resolve(PROJECT_ROOT, raw.voice.refAudio);
  raw.animations.idle = resolve(PROJECT_ROOT, raw.animations.idle);
  for (const [name, path] of Object.entries(raw.animations.gestures)) {
    raw.animations.gestures[name] = resolve(PROJECT_ROOT, path);
  }

  return raw;
}

export function listPersonas(): string[] {
  const personasDir = resolve(PROJECT_ROOT, "personas");
  if (!existsSync(personasDir)) return [];
  
  return readdirSync(personasDir)
    .filter((f: string) => f.endsWith(".json"))
    .map((f: string) => f.replace(".json", ""));
}
