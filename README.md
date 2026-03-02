<p align="center">
  <img src="src/assets/logo_dark.png" width="120" alt="TranscriptAI Logo"/>
</p>

<h1 align="center">TranscriptAI</h1>

<p align="center">
  <strong>AI-powered meeting recorder, transcriber & summarizer — fully on-device.</strong><br/>
  Record meetings in the background, transcribe with Whisper, summarize with Gemini / Groq / GPT-3.5.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React%20Native-0.73-61DAFB?logo=react" />
  <img src="https://img.shields.io/badge/TypeScript-5.0-3178C6?logo=typescript" />
  <img src="https://img.shields.io/badge/Platform-Android%20%7C%20iOS-green" />
  <img src="https://img.shields.io/badge/AI-Whisper%20%7C%20Gemini%20%7C%20Groq-blueviolet" />
  <img src="https://img.shields.io/badge/Offline-Supported-success" />
</p>

---

## 📋 Table of Contents

- [What is TranscriptAI?](#-what-is-transcriptai)
- [Key Features](#-key-features)
- [How It Works](#-how-it-works)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Configuration](#-configuration)
- [Screens & Modules](#-screens--modules)
- [Service Layer](#-service-layer)
- [AI Pipeline](#-ai-pipeline)
- [Security & Privacy](#-security--privacy)
- [Documentation](#-documentation)

---

## 🎙️ What is TranscriptAI?

**TranscriptAI** is a React Native mobile app designed to be your silent meeting assistant. Start a recording before your meeting, put your phone in your pocket, and walk away. When the meeting ends, stop the recording — the app automatically transcribes the audio on your device using **OpenAI Whisper** and generates a structured AI summary using **Google Gemini**, **Groq (LLaMA-3.3)**, or **OpenRouter (GPT-3.5)**.

Everything happens on your phone. Your audio never leaves your device.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🎤 **Background Recording** | Records audio even when screen is off, using Android Foreground Service |
| ⏸️ **Pause / Resume** | Pause and resume mid-meeting from the notification panel |
| 🧠 **On-Device Transcription** | Whisper GGML model runs locally — no audio uploaded anywhere |
| 📝 **AI Summaries** | Auto-generates meeting summary + topic outline using cloud LLMs |
| 🔁 **Offline Fallback** | If no internet, falls back to local TextRank statistical summarizer |
| 📄 **PDF Export** | Export session summary, outline, and transcript as a PDF and share |
| 🔒 **Encryption** | Optional XOR encryption for transcripts stored on-device |
| 🌙 **Dark / Light Theme** | Full dark mode support |
| 🔍 **Transcript Search** | Search within the full transcript on the session review screen |
| 🔊 **Audio Playback** | Play back the recorded audio with seek controls |

---

## ⚙️ How It Works

```
Start Recording
     │
     ▼
AudioService  ──► Saves audio in 30-second WAV chunks
     │
     ▼  (every 30s, in background)
OfflineService ──► Whisper transcribes each chunk serially
     │
     ▼  (after recording stops)
HybridSummarizer ──► Gemini → Groq → OpenRouter → LocalEngine
     │
     ▼
Session saved locally (encrypted if enabled)
     │
     ▼
RecordingBanner shows "✅ Ready — Tap to view"
```

### Step-by-Step Flow

1. **Record** — User taps Record. `RecordingManager` starts `AudioService` (16 kHz mono WAV) and a foreground notification with Pause/Resume/Stop buttons.
2. **Chunk** — Every 30 seconds, audio is split into a new chunk file. Each chunk is queued for transcription immediately.
3. **Transcribe** — `OfflineService` feeds chunks to Whisper one at a time (serial queue to avoid RAM exhaustion). Transcripts are timestamped and appended to the session.
4. **Summarize** — When the recording stops, `HybridSummarizer` sends the full transcript to cloud AI providers in priority order. If all fail, `LocalEngine` (TextRank) produces a statistical summary.
5. **Review** — The `SessionScreen` shows Summary, Outline, and full Transcript tabs, with an audio player and PDF export option.

---

## 🏗️ Architecture

The app uses a **Layered Singleton Service Architecture** optimized for background operation. Services live entirely outside of React — they survive navigation changes, component unmounts, and app backgrounding.

```
┌─────────────────────────────────────────────────────┐
│                    UI Layer (React)                  │
│  App.tsx → NavigationContainer → Screens            │
│  RecordingBanner (global overlay)                   │
│  RecordingContext ← SessionStateService (bridge)    │
└──────────────────────┬──────────────────────────────┘
                       │ calls / reads
┌──────────────────────▼──────────────────────────────┐
│                 Service Layer (Singletons)            │
│                                                      │
│  RecordingManager                                    │
│    ├── AudioService       (native audio)             │
│    ├── SessionStateService (state machine + events)  │
│    ├── NotificationService (foreground notification) │
│    ├── OfflineService     (Whisper transcription)    │
│    │     └── HybridSummarizer                        │
│    │           └── LocalEngine (TextRank fallback)   │
│    ├── StorageService     (AsyncStorage + encryption)│
│    └── ApiService         (optional server mode)     │
└─────────────────────────────────────────────────────┘
```

**Session State Machine:**
```
IDLE → RECORDING → UPLOADING → PROCESSING → READY
                 ↘                        ↘
                  PROCESSING               ERROR
                  (offline mode)
```

---

## 🛠️ Tech Stack

### Core
| | Technology | Version |
|---|---|---|
| Language | TypeScript | 5.0.4 |
| Framework | React Native | 0.73.0 |
| Platform | Android (primary), iOS | — |

### AI & Transcription
| | Library | Purpose |
|---|---|---|
| 🎙️ | `whisper.rn` ^0.5.5 | On-device Whisper transcription (GGML models) |
| ✨ | Google Gemini `gemini-2.0-flash` | Cloud summarization (1500 req/day) |
| ⚡ | Groq `llama-3.3-70b-versatile` | Cloud summarization fallback (1000 req/day) |
| 🌐 | OpenRouter `gpt-3.5-turbo` | Cloud summarization fallback (500 req/day) |
| 📊 | TextRank (LocalEngine) | Fully offline statistical summarization |

### Key Libraries
| Category | Library |
|---|---|
| Navigation | `@react-navigation/native-stack` |
| UI | `react-native-paper`, `react-native-vector-icons` |
| Audio | `react-native-audio-record`, `react-native-audio-recorder-player` |
| Storage | `@react-native-async-storage/async-storage`, `react-native-fs` |
| Notifications | `@notifee/react-native` (foreground service) |
| Networking | `axios` |
| PDF | `react-native-html-to-pdf`, `react-native-share` |

---

## 📁 Project Structure

```
mobile/
├── App.tsx                        # Root: providers + navigation stack
├── index.js                       # RN entry point + Notifee headless task
├── src/
│   ├── screens/
│   │   ├── LandingScreen.tsx      # Splash screen (2.5s → Home)
│   │   ├── HomeScreen.tsx         # Session list dashboard
│   │   ├── RecordingScreen.tsx    # Active recording UI (waveform, timer, transcript)
│   │   ├── SessionScreen.tsx      # Session review (summary / outline / transcript tabs)
│   │   └── SettingsScreen.tsx     # App config (server IP, model paths, theme, encryption)
│   ├── services/
│   │   ├── RecordingManager.ts    # ⭐ Master recording orchestrator
│   │   ├── AudioService.ts        # Native audio capture (16kHz WAV)
│   │   ├── OfflineService.ts      # Whisper transcription queue + summarization trigger
│   │   ├── StorageService.ts      # AsyncStorage CRUD + XOR encryption
│   │   ├── SessionStateService.ts # Recording state machine + event bus
│   │   ├── NotificationService.ts # Foreground service notification + action buttons
│   │   ├── ApiService.ts          # Optional online server HTTP client
│   │   └── MediaPipeService.ts    # Local LLM stub (future)
│   ├── summarizer/
│   │   ├── HybridSummarizer.ts    # Cloud → Local summarization cascade
│   │   └── LocalEngine.ts         # TextRank offline fallback
│   ├── context/
│   │   ├── RecordingContext.tsx   # Session state → React bridge
│   │   └── ThemeContext.tsx       # Dark/light theme provider
│   ├── components/
│   │   ├── RecordingBanner.tsx    # Global status bar (recording / processing / ready)
│   │   ├── MeetMindComponents.tsx # Shared UI (alerts, tabs, markdown renderer)
│   │   └── ThemeLogo.tsx          # Theme-aware app logo
│   ├── config/
│   │   ├── keys.example.ts        # API key template (copy → keys.ts)
│   │   └── keys.ts                # ⛔ gitignored — your real keys go here
│   ├── theme/colors.ts            # Light/dark color palettes
│   ├── types/                     # TypeScript declarations
│   └── utils/typography.ts        # normalize() font scaling
├── android/                       # Android native project
└── document/                      # Technical documentation
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js ≥ 18
- React Native CLI
- Android Studio + Android SDK (API 29+)
- A physical Android device (recommended for microphone access)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/rajkrish63/Transcriber-Ai.git
cd Transcriber-Ai

# 2. Install dependencies
npm install

# 3. Apply patches
npx patch-package

# 4. Set up API keys
cp src/config/keys.example.ts src/config/keys.ts
# Edit keys.ts and add your API keys

# 5. Run on Android
npx react-native run-android
```

### Download AI Models

The app needs two model files for full offline functionality. Download them in **Settings**:

| Model | Purpose | Size | Source |
|---|---|---|---|
| `ggml-base.en.bin` | Whisper transcription | ~142 MB | HuggingFace (auto-download in Settings) |
| `gemma-1.1-2b-it-gpu-int4.bin` | Local LLM summaries | ~1.2 GB | Google Drive (auto-download in Settings) |

Or manually set paths in **Settings → On-Device AI**.

---

## 🔧 Configuration

### API Keys (`src/config/keys.ts`)

Copy `keys.example.ts` to `keys.ts` and fill in your keys:

```typescript
export const API_KEYS = {
    google: 'YOUR_GOOGLE_GEMINI_API_KEY',   // aistudio.google.com
    groq: 'YOUR_GROQ_API_KEY',              // console.groq.com
    openrouter: 'YOUR_OPENROUTER_API_KEY',  // openrouter.ai
};
```

> ⚠️ `keys.ts` is gitignored — never commit real API keys.

### App Settings (via Settings Screen)

| Setting | Description | Default |
|---|---|---|
| **Offline Mode** | Use on-device Whisper instead of server | `true` |
| **Session Encryption** | XOR-encrypt transcripts at rest | `false` |
| **Dark Mode** | Toggle dark/light theme | `light` |
| **Server IP** | Backend server URL (online mode only) | `10.163.77.68:5000` |
| **Whisper Model Path** | Path to GGML .bin file | _(download in settings)_ |
| **Summary Model Path** | Path to local LLM .bin file | _(download in settings)_ |

---

## 📱 Screens & Modules

### 🏠 HomeScreen
Main dashboard showing all past recording sessions. Each session card shows the AI-generated title (extracted from summary), date, duration, and processing status. A **"Pending Analyses"** banner appears when sessions have a transcript but no summary yet — tap it to resume processing.

### 🎙️ RecordingScreen
The active recording interface. Shows:
- Live elapsed timer
- Animated waveform bars
- Live transcript (updated every 5 seconds)
- Back-press guard to prevent accidental exit during recording

### 📄 SessionScreen
Full review of a completed session with three tabs:
- **Summary** — AI-generated markdown summary
- **Outline** — Topic outline with bullet points
- **Transcript** — Full timestamped transcript with search

Also includes: audio playback with seek controls, PDF export, and delete.

### ⚙️ SettingsScreen
Configure server URL, toggle offline/online mode, enable encryption, download AI model files, and switch dark/light theme.

---

## 🔌 Service Layer

All services are **singletons** — single instances shared app-wide, living outside React's render cycle.

| Service | Role |
|---|---|
| `RecordingManager` | Coordinates the full recording pipeline — starts/stops `AudioService`, manages 30s chunk timer and 1s notification timer |
| `AudioService` | Wraps `react-native-audio-record` — 16kHz mono WAV, permission handling |
| `OfflineService` | Serial Whisper transcription queue — one chunk at a time to prevent OOM crashes |
| `SessionStateService` | State machine (`IDLE → RECORDING → PROCESSING → READY`) — emits events to both React context and `DeviceEventEmitter` |
| `NotificationService` | Foreground service notification with Pause/Resume/Stop action buttons |
| `StorageService` | AsyncStorage CRUD for sessions and settings, transparent XOR encryption/decryption |
| `ApiService` | HTTP client for optional server-side transcription mode |

---

## 🧠 AI Pipeline

### Transcription (On-Device)
- **Model:** Whisper GGML `base.en` (~142 MB)
- **Library:** `whisper.rn`
- **Config:** `{ maxThreads: 4, language: 'en', beamSize: 5, bestOf: 5 }`
- **Hallucination filter:** Discards `[BLANK_AUDIO]`, `[MUSIC PLAYING]`, `Thanks for watching`, etc.

### Summarization (Cascade)
```
1. Google Gemini (gemini-2.0-flash)    — 1,500 requests/day
2. Groq (llama-3.3-70b-versatile)     — 1,000 requests/day
3. OpenRouter (gpt-3.5-turbo)         — 500 requests/day
4. Local LLM (MediaPipe/Gemma 2B)     — unlimited, on-device
5. LocalEngine (TextRank)             — unlimited, fully offline
```

The `HybridSummarizer` tries each provider in order, tracks daily quotas with auto-reset, and falls through to the next on failure. Responses are cached in-memory for 24 hours.

**Prompt format:** The AI is asked to return responses in tagged blocks:
```
[SUMMARY]...[/SUMMARY]
[OUTLINE]...[/OUTLINE]
```

---

## 🔒 Security & Privacy

| Concern | Implementation |
|---|---|
| **Audio data** | Never uploaded in offline mode. All audio stays on-device. |
| **Transcripts** | Optionally encrypted with XOR cipher before AsyncStorage write |
| **API keys** | `keys.ts` is gitignored. Use `keys.example.ts` as template. |
| **Background recording** | Uses `FOREGROUND_SERVICE_TYPE_MICROPHONE` (Android 14 compliant) |
| **Battery optimization** | Prompts user to disable battery optimization to prevent OS killing the recording service |

> For a production deployment, replace XOR encryption with Android Keystore / iOS Keychain and load API keys from a backend proxy.

---

## 📚 Documentation

Full technical documentation is available in [`document/TranscriptAI_Technical_Documentation.md`](document/TranscriptAI_Technical_Documentation.md).

It covers:
- Complete API reference for all services, screens, and components
- Data models (`Session`, `Settings`, `SessionSnapshot`)
- Step-by-step implementation flow diagrams
- State machine diagram
- IEEE bibliography [1–27]

---

## 📄 License

© 2026 Transcriber Teams — All rights reserved.
