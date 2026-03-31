<div align="center">

<img src="https://img.shields.io/badge/platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white"/>
<img src="https://img.shields.io/badge/React_Native-0.73-61DAFB?style=for-the-badge&logo=react&logoColor=white"/>
<img src="https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white"/>
<img src="https://img.shields.io/badge/Whisper-on--device-FF6B35?style=for-the-badge&logo=openai&logoColor=white"/>
<img src="https://img.shields.io/badge/license-All%20Rights%20Reserved-red?style=for-the-badge"/>

<br/><br/>

# 🎙️ TranscriptAI

### Your silent meeting assistant — fully on-device.

Record in the background. Transcribe with Whisper. Summarize with AI.  
**Your audio never leaves your phone.**

<br/>

[Features](#-key-features) · [How it works](#-how-it-works) · [Architecture](#-architecture) · [Getting started](#-getting-started) · [Configuration](#-configuration) · [Screens](#-screens) · [AI pipeline](#-ai-pipeline) · [Privacy](#-security--privacy)

</div>

---

## 🎬 Demo

> Start a recording, put your phone in your pocket, walk into your meeting.  
> When you're done — a full AI summary is waiting for you.

| Recording | Live transcript | AI summary |
|:---------:|:---------------:|:----------:|
| *(screen recording GIF)* | *(screen recording GIF)* | *(screen recording GIF)* |

> 💡 **To add demo GIFs**: Record your screen with `adb screenrecord`, convert to GIF with [Gifski](https://github.com/ImageOptim/gifski), and replace the placeholders above.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🎤 **Background recording** | Records even when the screen is off, using Android Foreground Service |
| ⏸️ **Pause / Resume** | Control recordings from the notification panel without opening the app |
| 🧠 **On-device transcription** | Whisper GGML runs locally — zero audio upload, zero cloud dependency |
| 📝 **AI summaries** | Auto-generates structured meeting summary + topic outline |
| 🔁 **Offline fallback** | If no internet, falls back to on-device TextRank summarization |
| 📄 **PDF export** | Export summary, outline, and full transcript as a shareable PDF |
| 🔒 **Transcript encryption** | Optional XOR encryption for transcripts stored on-device |
| 🔍 **Transcript search** | Full-text search across any session's transcript |
| 🔊 **Audio playback** | Play back the original recording with seek controls |
| 🌙 **Dark / Light theme** | Full dark mode support throughout the app |

---

## ⚙️ How It Works

```
Start recording
      │
      ▼
AudioService ──────────► Saves audio as 30-second WAV chunks (16kHz mono)
      │
      ▼  (every 30s, runs in background)
OfflineService ─────────► Whisper transcribes each chunk serially
      │
      ▼  (after recording stops)
HybridSummarizer ───────► Gemini → Groq → OpenRouter → LocalEngine (TextRank)
      │
      ▼
Session saved locally (encrypted if enabled)
      │
      ▼
RecordingBanner ────────► "✅ Ready — Tap to view"
```

### Step-by-step

1. **Record** — User taps Record. `RecordingManager` starts `AudioService` (16kHz mono WAV) and a foreground notification with Pause / Resume / Stop buttons.
2. **Chunk** — Every 30 seconds, audio is split into a new chunk file and immediately queued for transcription.
3. **Transcribe** — `OfflineService` feeds chunks to Whisper one at a time (serial queue to prevent RAM exhaustion). Transcripts are timestamped and appended to the session.
4. **Summarize** — When recording stops, `HybridSummarizer` tries cloud providers in priority order. If all fail, `LocalEngine` (TextRank) produces a fully offline statistical summary.
5. **Review** — `SessionScreen` shows Summary, Outline, and Transcript tabs with audio playback and PDF export.

---

## 🏗️ Architecture

TranscriptAI uses a **Layered Singleton Service Architecture** optimised for background operation. All services live outside of React — they survive navigation changes, component unmounts, and full app backgrounding.

```
┌─────────────────────────────────────────────────────────┐
│                     UI Layer (React)                    │
│   App.tsx → NavigationContainer → Screens               │
│   RecordingBanner (global overlay)                      │
│   RecordingContext  ←  SessionStateService (bridge)     │
└──────────────────────────┬──────────────────────────────┘
                           │ calls / reads
┌──────────────────────────▼──────────────────────────────┐
│               Service Layer (Singletons)                │
│                                                         │
│  RecordingManager                                       │
│    ├── AudioService          (native audio capture)     │
│    ├── SessionStateService   (state machine + events)   │
│    ├── NotificationService   (foreground notification)  │
│    ├── OfflineService        (Whisper transcription)    │
│    │     └── HybridSummarizer                           │
│    │           └── LocalEngine  (TextRank fallback)     │
│    ├── StorageService        (AsyncStorage + encryption)│
│    └── ApiService            (optional server mode)     │
└─────────────────────────────────────────────────────────┘
```

### Session state machine

```
IDLE ──► RECORDING ──► UPLOADING ──► PROCESSING ──► READY
                  ↘                              ↘
               PROCESSING                       ERROR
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

### AI & transcription

| Library | Purpose |
|---|---|
| `whisper.rn ^0.5.5` | On-device Whisper transcription (GGML models) |
| `Google Gemini gemini-2.0-flash` | Cloud summarization — 1,500 req/day |
| `Groq llama-3.3-70b-versatile` | Cloud summarization fallback — 1,000 req/day |
| `OpenRouter gpt-3.5-turbo` | Cloud summarization fallback — 500 req/day |
| `TextRank (LocalEngine)` | Fully offline statistical summarization |

### Key libraries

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
├── App.tsx                         # Root: providers + navigation stack
├── index.js                        # RN entry point + Notifee headless task
├── src/
│   ├── screens/
│   │   ├── LandingScreen.tsx       # Splash screen (2.5s → Home)
│   │   ├── HomeScreen.tsx          # Session list dashboard
│   │   ├── RecordingScreen.tsx     # Active recording UI (waveform, timer, live transcript)
│   │   ├── SessionScreen.tsx       # Session review (summary / outline / transcript tabs)
│   │   └── SettingsScreen.tsx      # App config (server IP, model paths, theme, encryption)
│   ├── services/
│   │   ├── RecordingManager.ts     # ⭐ Master recording orchestrator
│   │   ├── AudioService.ts         # Native audio capture (16kHz WAV)
│   │   ├── OfflineService.ts       # Whisper transcription queue + summarization trigger
│   │   ├── StorageService.ts       # AsyncStorage CRUD + XOR encryption
│   │   ├── SessionStateService.ts  # State machine + event bus
│   │   ├── NotificationService.ts  # Foreground notification + action buttons
│   │   ├── ApiService.ts           # Optional online server HTTP client
│   │   └── MediaPipeService.ts     # Local LLM stub (in progress)
│   ├── summarizer/
│   │   ├── HybridSummarizer.ts     # Cloud → Local summarization cascade
│   │   └── LocalEngine.ts          # TextRank offline fallback
│   ├── context/
│   │   ├── RecordingContext.tsx    # Session state → React bridge
│   │   └── ThemeContext.tsx        # Dark/light theme provider
│   ├── components/
│   │   ├── RecordingBanner.tsx     # Global status bar
│   │   ├── MeetMindComponents.tsx  # Shared UI (alerts, tabs, markdown renderer)
│   │   └── ThemeLogo.tsx           # Theme-aware app logo
│   ├── config/
│   │   ├── keys.example.ts         # API key template — copy to keys.ts
│   │   └── keys.ts                 # ⛔ gitignored — never commit
│   ├── theme/colors.ts             # Light/dark color palettes
│   ├── types/                      # TypeScript declarations
│   └── utils/typography.ts         # normalize() font scaling
├── android/                        # Android native project
└── document/                       # Technical documentation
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
# Edit keys.ts and fill in your keys

# 5. Run on Android
npx react-native run-android
```

### Download AI models

The app needs two model files. Download them inside **Settings → On-Device AI**:

| Model | Purpose | Size | Source |
|---|---|---|---|
| `ggml-base.en.bin` | Whisper transcription | ~142 MB | HuggingFace (auto-download) |
| `gemma-1.1-2b-it-gpu-int4.bin` | Local LLM summaries | ~1.2 GB | Google Drive (auto-download) |

> Or set custom model paths manually in **Settings → On-Device AI**.

---

## 🔧 Configuration

### API keys (`src/config/keys.ts`)

Copy `keys.example.ts` → `keys.ts` and fill in your keys:

```typescript
export const API_KEYS = {
    google: 'YOUR_GOOGLE_GEMINI_API_KEY',   // aistudio.google.com
    groq: 'YOUR_GROQ_API_KEY',              // console.groq.com
    openrouter: 'YOUR_OPENROUTER_API_KEY',  // openrouter.ai
};
```

> ⚠️ `keys.ts` is gitignored — never commit real API keys.

### App settings (via Settings screen)

| Setting | Description | Default |
|---|---|---|
| Offline Mode | Use on-device Whisper instead of server | `true` |
| Session Encryption | XOR-encrypt transcripts at rest | `false` |
| Dark Mode | Toggle dark/light theme | `light` |
| Server IP | Backend URL (online mode only) | `10.163.77.68:5000` |
| Whisper Model Path | Path to GGML `.bin` file | *(download in settings)* |
| Summary Model Path | Path to local LLM `.bin` file | *(download in settings)* |

---

## 📱 Screens

### 🏠 Home screen
Main dashboard showing all past recording sessions. Each card shows the AI-generated session title, date, duration, and processing status. A "Pending Analyses" banner appears when sessions have a transcript but no summary yet — tap to resume processing.

### 🎙️ Recording screen
Active recording interface with a live elapsed timer, animated waveform, and live transcript that updates every 5 seconds. Back-press is guarded to prevent accidental exit mid-recording.

### 📄 Session screen
Full review of a completed session with three tabs:
- **Summary** — AI-generated markdown summary
- **Outline** — Topic outline with bullet points
- **Transcript** — Full timestamped transcript with full-text search

Also includes audio playback with seek controls, PDF export, and delete.

### ⚙️ Settings screen
Configure server URL, toggle offline/online mode, enable encryption, download AI model files, and switch theme.

---

## 🧠 AI Pipeline

### Transcription (on-device)

| Property | Value |
|---|---|
| Model | Whisper GGML `base.en` (~142 MB) |
| Library | `whisper.rn` |
| Config | `{ maxThreads: 4, language: 'en', beamSize: 5, bestOf: 5 }` |
| Hallucination filter | Discards `[BLANK_AUDIO]`, `[MUSIC PLAYING]`, `Thanks for watching`, etc. |

### Summarization cascade

```
1. Google Gemini  (gemini-2.0-flash)       — 1,500 req/day
2. Groq           (llama-3.3-70b)          — 1,000 req/day
3. OpenRouter     (gpt-3.5-turbo)          —   500 req/day
4. Local LLM      (MediaPipe / Gemma 2B)   — unlimited, on-device
5. LocalEngine    (TextRank)               — unlimited, fully offline
```

`HybridSummarizer` tries each provider in order, tracks daily quotas with auto-reset, and falls through to the next on failure. Responses are cached in-memory for 24 hours.

### Prompt format

The AI returns responses in tagged blocks for reliable parsing:

```
[SUMMARY]...[/SUMMARY]
[OUTLINE]...[/OUTLINE]
```

---

## 🔒 Security & Privacy

| Concern | Implementation |
|---|---|
| Audio data | Never uploaded in offline mode — all audio stays on-device |
| Transcripts | Optionally encrypted with XOR cipher before `AsyncStorage` write |
| API keys | `keys.ts` is gitignored — use `keys.example.ts` as template |
| Background recording | Uses `FOREGROUND_SERVICE_TYPE_MICROPHONE` (Android 14 compliant) |
| Battery optimisation | Prompts user to disable battery optimisation to prevent OS from killing the service |

> For production deployment, replace XOR encryption with Android Keystore / iOS Keychain and load API keys from a backend proxy.

---

## 📚 Documentation

Full technical documentation is in [`document/TranscriptAI_Technical_Documentation.md`](./document/TranscriptAI_Technical_Documentation.md).

Covers:
- Complete API reference for all services, screens, and components
- Data models (`Session`, `Settings`, `SessionSnapshot`)
- Step-by-step implementation flow diagrams
- State machine diagram
- IEEE bibliography [1–27]

---

## 🗺️ Roadmap

- [ ] Add demo screen recordings / GIFs to README
- [ ] iOS support (audio permissions + background mode)
- [ ] Replace XOR encryption with Android Keystore
- [ ] Complete MediaPipe / Gemma 2B local summarization integration
- [ ] Tamil language support (Whisper multilingual model)
- [ ] Speaker diarization (who said what)

---

## 👤 Author

**Rajesh S**  
B.Tech Information Technology — Mahendra College of Engineering, Salem  
📧 rajkrish2255@gmail.com  
🔗 [LinkedIn](https://www.linkedin.com/in/rajesh-s-337414256) · [GitHub](https://github.com/rajkrish63)

---

<div align="center">

© 2026 Transcriber Teams — All rights reserved.

*Built for privacy. Built for offline. Built on a Samsung Galaxy Tab A8.*

</div>
