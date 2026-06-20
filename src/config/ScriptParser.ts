import type { Script, ScriptSegment } from "./PersonaSchema.js";
import { readFileSync } from "node:fs";

/**
 * Parse script.txt into structured segments.
 * 
 * Format:
 *   TITULO: TITLE TEXT
 *   DURACION_INTRO: 3
 *   
 *   Regular text...
 *   [gesto:gesture_name]
 *   More text...
 */
export function parseScript(filePath: string): Script {
  const content = readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  
  let title = "";
  let introDuration = 3;
  const segments: ScriptSegment[] = [];
  let currentText = "";
  let currentGestures: string[] = [];
  
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue; // skip empty lines
    
    // Parse TITULO: directive
    if (line.toUpperCase().startsWith("TITULO:")) {
      title = line.slice(7).trim();
      continue;
    }
    
    // Parse DURACION_INTRO: directive
    if (line.toUpperCase().startsWith("DURACION_INTRO:")) {
      introDuration = parseInt(line.slice(16).trim(), 10) || 3;
      continue;
    }
    
    // Parse [gesto:name] markers
    const gestureMatch = line.match(/^\[gesto:(.+)\]$/);
    if (gestureMatch) {
      currentGestures.push(gestureMatch[1].trim());
      continue;
    }
    
    // Regular text — accumulate
    currentText += (currentText ? " " : "") + line;
  }
  
  // Final segment
  if (currentText) {
    segments.push({ text: currentText, gestures: currentGestures });
  }
  
  // Build full text for TTS (concatenate all segments, strip markers)
  const fullText = segments.map(s => s.text).join(" ");
  
  return { title, introDuration, segments, fullText };
}
