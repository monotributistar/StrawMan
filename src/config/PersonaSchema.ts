// Persona configuration schema
// One JSON file per persona: personas/{id}.json

export interface PersonaPalette {
  primary: string;      // "#1a1a2e"
  secondary: string;    // "#c9a96e"
  accent: string;       // "#e94560"
  background: string;   // "#2c2c3a"
}

export interface PersonaTypography {
  titleFont: string;       // "Playfair Display"
  bodyFont: string;        // "Lato"
  titleWeight: string;     // "700"
  titleSize: number;       // 48 (px)
  lowerThirdSize: number;  // 24 (px)
}

export interface PersonaVoice {
  refAudio: string;     // "assets/voices/abogado-ref.wav"
  speed: number;        // 1.0 (0.5-2.0)
  cfgStrength: number;  // 2.0 (0-10)
  nfeSteps: number;     // 32 (8-64)
  removeSilence: boolean;
}

export interface PersonaAnimations {
  idle: string;         // "assets/animations/idle.glb"
  gestures: Record<string, string>;  // {"point": "assets/animations/gesture-point.glb"}
}

export interface PersonaOverlay {
  introTitle: string;      // "ANALISIS JURIDICO"
  introDuration: number;   // 3 (seconds)
  lowerThirdName: string;  // "Dr. Martinez"
  lowerThirdRole: string;  // "Analista Juridico"
}

export interface PersonaConfig {
  id: string;
  name: string;
  role: string;
  vrm: string;
  texture: string;
  palette: PersonaPalette;
  typography: PersonaTypography;
  voice: PersonaVoice;
  animations: PersonaAnimations;
  overlay: PersonaOverlay;
}

// Parsed script segments
export interface ScriptSegment {
  text: string;
  gestures: string[];  // gesture names triggered at this segment
}

export interface Script {
  title: string;
  introDuration: number;
  segments: ScriptSegment[];
  fullText: string;  // concatenated text for TTS
}

export interface RenderOptions {
  script: string;         // path to script.txt
  persona: string;        // persona id
  output?: string;        // output MP4 path
  fps: number;            // default 30
  resolution: string;     // "1920x1080"
}

export interface TTSParams {
  speed: number;
  cfgStrength: number;
  nfeSteps: number;
  removeSilence: boolean;
}

export interface AudioResult {
  audioPath: string;
  duration: number;
  info: string;
}
