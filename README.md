# 🎭 StrawMan

Marioneta 3D para contenido de noticias — pipeline texto → TTS con voice cloning → animación 3D → MP4 con overlays personalizables.

## Concepto

Un personaje base 3D (straw man) que cambia de ropa, voz y entorno según la **persona** que interpreta:

| Persona | Rol | Ropa | Voz |
|---|---|---|---|
| `abogado` | Dr. Martinez — Analista Jurídico | Traje, corbata | Grave, formal |
| `obrero` | Ramirez — Construcción | Overol, casco | Rasposa, coloquial |
| `anciana` | Doña Rosa — Vecina | Vestido | Temblorosa |
| `militante` | Carlos — Militante Político | Ropa casual | Apasionada |

Cada persona se define en un archivo JSON (`personas/{id}.json`). Agregar una nueva persona es solo crear un JSON nuevo — sin tocar código.

## Pipeline

```
script.txt + persona.json
        │
        ▼
  f5-tts-spanish ──→ audio.wav (voz clonada)
  (HF Space #6)
        │
        ▼
  Three.js + VRM ──→ animación 3D (lip-sync + gestos)
  (@pixiv/three-vrm)
        │
        ▼
  Puppeteer ──→ captura frames 30fps
        │
        ▼
  FFmpeg ──→ output/{persona}-{timestamp}.mp4 (1080p)
```

## Stack

| Componente | Tecnología | Por qué |
|---|---|---|
| Avatar 3D | VRM + @pixiv/three-vrm v3.5.4 | Formato abierto, blendshapes, web nativo |
| Creación avatar | VRoid Studio (gratis) | Diseñado para VRM, UI accesible |
| TTS | f5-tts-spanish (HF Space #6) | Voice cloning, Zero GPU gratis |
| Lip-sync | Amplitud de audio → mouth_open | Simple, sin dependencias externas |
| Animaciones | Mixamo (.fbx → .glb) | Librería gratuita de animaciones |
| Overlays | HTML/CSS sobre canvas | Fuentes web, animaciones CSS |
| Grabación | Puppeteer + FFmpeg | Headless, calidad máxima |
| Runtime | Node.js 20+ / pnpm / TypeScript | |

## Requisitos previos

- **Node.js 20+** con pnpm
- **FFmpeg** — `brew install ffmpeg`
- **HF_TOKEN** — `export HF_TOKEN=hf_...` (para f5-tts-spanish)
- **VRoid Studio** — https://vroid.com/en/studio (gratis, macOS/Windows)
- **Mixamo** — https://mixamo.com (Adobe, gratis) para animaciones

## Instalación

```bash
git clone https://github.com/monotributistar/StrawMan.git
cd StrawMan
pnpm install
```

## Uso

```bash
# Listar personas disponibles
pnpm tsx src/cli.ts list-personas

# Verificar salud del Space TTS
pnpm tsx src/cli.ts check-space

# Renderizar video
pnpm tsx src/cli.ts render --script test/noticia.txt --persona abogado

# Con opciones
pnpm tsx src/cli.ts render \
  --script test/noticia.txt \
  --persona abogado \
  --fps 30 \
  --resolution 1920x1080 \
  --output output/mi-video.mp4
```

## Formato de script

```
TITULO: ANALISIS JURIDICO
DURACION_INTRO: 3

Hoy analizamos la reforma laboral y sus consecuencias para el mercado de trabajo.

[gesto:adjust_glasses]
Los datos muestran que la flexibilizacion no genero el empleo prometido.

[gesto:point_forward]
Veamos los numeros: en 2025 la tasa de desempleo subio 2.3 puntos.

[gesto:cross_arms]
La conclusion es clara: necesitamos politicas mas integrales.
```

- `TITULO:` — texto del título de apertura
- `DURACION_INTRO:` — segundos que se muestra el título
- `[gesto:name]` — dispara una animación en ese punto (debe existir en persona.json)

## Formato de persona

```jsonc
// personas/abogado.json
{
  "id": "abogado",
  "name": "Dr. Martinez",
  "role": "Analista Juridico",
  
  "vrm": "assets/models/strawman-base.vrm",
  "texture": "assets/textures/abogado-traje.png",
  
  "palette": {
    "primary": "#1a1a2e",
    "secondary": "#c9a96e",
    "accent": "#e94560",
    "background": "#2c2c3a"
  },
  
  "typography": {
    "titleFont": "Playfair Display",
    "bodyFont": "Lato",
    "titleWeight": "700",
    "titleSize": 48,
    "lowerThirdSize": 24
  },
  
  "voice": {
    "refAudio": "assets/voices/Jorge-ref.wav",
    "speed": 1.0,
    "cfgStrength": 2.0,
    "nfeSteps": 32,
    "removeSilence": true
  },
  
  "animations": {
    "idle": "assets/animations/idle.glb",
    "gestures": {
      "adjust_glasses": "assets/animations/gesture-adjust-glasses.glb",
      "point_forward": "assets/animations/gesture-point.glb",
      "cross_arms": "assets/animations/gesture-cross-arms.glb"
    }
  },
  
  "overlay": {
    "introTitle": "ANALISIS JURIDICO",
    "introDuration": 3,
    "lowerThirdName": "Dr. Martinez",
    "lowerThirdRole": "Analista Juridico"
  }
}
```

## Estructura del proyecto

```
StrawMan/
├── src/
│   ├── cli.ts                  # CLI (commander)
│   ├── server.ts               # Express server (:3100)
│   ├── config/
│   │   ├── PersonaSchema.ts    # TypeScript types
│   │   ├── loadPersona.ts      # Load + validate persona JSON
│   │   └── ScriptParser.ts     # Parse script.txt
│   ├── tts/
│   │   └── F5TTSClient.ts      # HTTP client for f5-tts-spanish
│   ├── engine/                 # (Fase 1+) Three.js engine
│   ├── render/                 # (Fase 5+) Puppeteer + FFmpeg
│   └── overlays/               # (Fase 4+) Overlay system
├── public/
│   ├── index.html              # Render page shell
│   └── render.js               # Browser-side Three.js scene
├── personas/                   # One JSON per persona
├── assets/
│   ├── models/                 # .vrm files
│   ├── textures/               # Clothing textures
│   ├── animations/             # .glb Mixamo clips
│   └── voices/                 # Reference audio .wav files
├── test/
│   └── noticia.txt             # Sample script
├── output/                     # Generated MP4s (gitignored)
└── frames/                     # Temp frame PNGs (gitignored)
```

## Estado del proyecto

| Fase | Estado | Descripción |
|---|---|---|
| EXPLORE | ✅ | Landscape de herramientas |
| SPEC | ✅ | 5 user stories, 6 fases |
| DESIGN | ✅ | Arquitectura detallada, contratos |
| Fase 0 | ✅ | Setup: repo, deps, CLI, 4 personas, voces |
| Fase 1 | ✅ | Three.js engine, Express, placeholder VRM, idle |
| Fase 2 | ⏳ | TTS + Lip-sync (F5TTSClient ya escrito) |
| Fase 3 | ⏳ | Mixamo animations |
| Fase 4 | ⏳ | Overlay system completo |
| Fase 5 | ⏳ | Puppeteer frame capture + FFmpeg |
| Fase 6 | ⏳ | E2E tests |

## Pendientes (para el usuario)

- [ ] Descargar VRoid Studio de https://vroid.com/en/studio
- [ ] Crear `strawman-base.vrm` (personaje base genérico)
- [ ] Crear 4 texturas de ropa (traje, overol, vestido, casual)
- [ ] `export HF_TOKEN=hf_...`
- [ ] Crear cuenta en Mixamo (https://mixamo.com)

## Notas técnicas

- **Servidor de desarrollo**: Puerto 3100 (`PORT=3100 npx tsx src/server.ts`). Puertos 3000 y 3001 ocupados por otros proyectos.
- **VRM fallback**: Si no encuentra el .vrm, muestra un placeholder (figura geométrica simple)
- **f5-tts-spanish**: HF Space #6, Zero GPU, cold start ~15s, warm < 5s
- **Voces POC**: Generadas con macOS `say`. Calidad baja — reemplazar con voces reales o f5-tts-spanish
- **NVIDIA subagentes**: Caídos con 401 — implementación directa
- **FFmpeg**: v8.0.1 en `/opt/homebrew/bin/ffmpeg`

## Documentación completa

La especificación detallada, diseño de arquitectura y log del proyecto están en Obsidian:
- `~/vault/Projects/StrawMan.md` — Project note
- `~/vault/Projects/StrawMan - Design.md` — Arquitectura detallada (contratos, data flow, componentes)
