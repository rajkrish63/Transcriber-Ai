# TranscriptAI Mobile — Technical Documentation

> **Version:** 0.0.1 · **Platform:** Android (primary), iOS  
> **Date:** March 2026 · **Prepared by:** Antigravity AI

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Architecture Overview](#3-architecture-overview)
4. [Directory Structure](#4-directory-structure)
5. [Application Entry Point](#5-application-entry-point)
6. [Screens](#6-screens)
   - 6.1 [LandingScreen](#61-landingscreen)
   - 6.2 [HomeScreen](#62-homescreen)
   - 6.3 [RecordingScreen](#63-recordingscreen)
   - 6.4 [SessionScreen](#64-sessionscreen)
   - 6.5 [SettingsScreen](#65-settingsscreen)
7. [Services Layer](#7-services-layer)
   - 7.1 [RecordingManager](#71-recordingmanager)
   - 7.2 [AudioService](#72-audioservice)
   - 7.3 [OfflineService](#73-offlineservice)
   - 7.4 [StorageService](#74-storageservice)
   - 7.5 [SessionStateService](#75-sessionstateservice)
   - 7.6 [NotificationService](#76-notificationservice)
   - 7.7 [ApiService](#77-apiservice)
   - 7.8 [MediaPipeService](#78-mediapipeservice)
8. [Summarizer Layer](#8-summarizer-layer)
   - 8.1 [HybridSummarizer](#81-hybridsummarizer)
   - 8.2 [LocalEngine](#82-localengine)
9. [Context Providers](#9-context-providers)
   - 9.1 [RecordingContext](#91-recordingcontext)
   - 9.2 [ThemeContext](#92-themecontext)
10. [Components](#10-components)
    - 10.1 [RecordingBanner](#101-recordingbanner)
    - 10.2 [MeetMindComponents](#102-meetmindcomponents)
    - 10.3 [ThemeLogo](#103-themelogo)
11. [Data Models & Types](#11-data-models--types)
12. [Configuration](#12-configuration)
13. [Implementation Flow — Key Processes](#13-implementation-flow--key-processes)
    - 13.1 [Recording Flow](#131-recording-flow)
    - 13.2 [Offline Transcription Flow](#132-offline-transcription-flow)
    - 13.3 [Summarization Flow](#133-summarization-flow)
    - 13.4 [Session View Flow](#134-session-view-flow)
14. [State Machine](#14-state-machine)
15. [Security & Privacy](#15-security--privacy)
16. [Android-Specific Implementation](#16-android-specific-implementation)

---

## 1. Project Overview

**TranscriptAI** is a React Native mobile application that records audio from meetings, transcribes it using on-device AI (OpenAI Whisper via `whisper.rn`), and generates structured meeting summaries via a cascade of cloud AI providers (Google Gemini → Groq → OpenRouter) with a local statistical TextRank fallback.

**Core capabilities:**
- Background audio recording with foreground service (survives screen-off)
- Pause/resume recording with notification panel controls
- On-device transcription — no audio data leaves the device
- AI-generated meeting summaries + topic outlines
- PDF export and sharing of session reports
- Audio playback of recorded sessions
- Per-session XOR encryption of transcript data at rest
- Light/Dark theme

---

## 2. Technology Stack

### Language & Runtime
| Technology | Version | Role |
|---|---|---|
| **TypeScript** | 5.0.4 | Primary language |
| **React Native** | 0.73.0 | Cross-platform mobile framework |
| **React** | 18.2.0 | UI component model |
| **Node.js** | ≥ 18 | Development toolchain |

### Navigation
| Library | Version | Role |
|---|---|---|
| `@react-navigation/native` | ^6.1.9 | Navigation container |
| `@react-navigation/native-stack` | ^6.9.17 | Stack-based screen navigation |

### UI & Styling
| Library | Version | Role |
|---|---|---|
| `react-native-paper` | ^5.15.0 | Material Design components |
| `react-native-safe-area-context` | ^4.10.5 | Safe area insets |
| `react-native-screens` | ^3.31.1 | Native screen containers |
| `react-native-vector-icons` | ^10.3.0 | Icon set |

### Audio
| Library | Version | Role |
|---|---|---|
| `react-native-audio-record` | ^0.2.2 | Low-level audio recording (WAV, 16 kHz, mono) |
| `react-native-audio-recorder-player` | 3.5.3 | Audio playback with seek/progress |

### AI & ML
| Library | Version | Role |
|---|---|---|
| `whisper.rn` | ^0.5.5 | On-device speech recognition (Whisper GGML models) |

### File System & Storage
| Library | Version | Role |
|---|---|---|
| `@react-native-async-storage/async-storage` | ^2.2.0 | Key-value persistent storage for sessions/settings |
| `react-native-fs` | ^2.20.0 | Native file system access |
| `react-native-document-picker` | ^9.3.1 | File picker for model import |

### Networking
| Library | Version | Role |
|---|---|---|
| `axios` | ^0.27.2 | HTTP client for online/server API mode |
| `fetch` (built-in) | — | HTTP requests in HybridSummarizer (cloud APIs) |

### Notifications & Background
| Library | Version | Role |
|---|---|---|
| `@notifee/react-native` | ^9.1.8 | Foreground service notifications with action buttons |
| `react-native-keep-awake` | ^4.0.0 | Prevent screen from sleeping during recording |

### Document & Sharing
| Library | Version | Role |
|---|---|---|
| `react-native-html-to-pdf` | ^1.3.0 | HTML → PDF generation |
| `react-native-share` | ^12.2.5 | Native share dialog |

### Build & Dev Tools
| Tool | Version | Role |
|---|---|---|
| Babel | ^7.20.0 | JavaScript transpiler |
| ESLint | ^8.19.0 | Linting |
| Prettier | 2.8.8 | Code formatting |
| Jest | ^29.6.3 | Unit testing |
| Metro | built-in | React Native bundler |
| `patch-package` | ^8.0.1 | Patch third-party npm packages |

### Cloud AI Providers (for Summarization)
| Provider | Model | Daily Limit |
|---|---|---|
| **Google Gemini** | `gemini-2.0-flash` | 1,500 requests/day |
| **Groq** | `llama-3.3-70b-versatile` | 1,000 requests/day |
| **OpenRouter** | `openai/gpt-3.5-turbo` | 500 requests/day |

---

## 3. Architecture Overview

The application follows a **layered singleton service architecture** designed for background-safe operation:

```mermaid
graph TD
    subgraph UI_Layer["UI Layer (React)"]
        A[App.tsx] --> B[NavigationContainer]
        B --> C[Screens]
        A --> D[RecordingBanner - Global]
        A --> E[RecordingContext Provider]
        A --> F[ThemeContext Provider]
    end

    subgraph Service_Layer["Service Layer (Singletons)"]
        RM[RecordingManager] --> AS[AudioService]
        RM --> SS[SessionStateService]
        RM --> NS[NotificationService]
        RM --> OS[OfflineService]
        RM --> STO[StorageService]
        RM --> API[ApiService]
        OS --> HS[HybridSummarizer]
        HS --> LE[LocalEngine]
    end

    subgraph State_Bridge["State Bridge"]
        SS -- "DeviceEventEmitter / .on(change)" --> E
        E -- "useRecordingSession()" --> D
        E -- "useRecordingSession()" --> C
    end

    C -- "calls" --> RM
    C -- "reads" --> STO
```

**Key design decisions:**
- **Singleton services** — All services are module-level singletons exported as `default`. They live outside React and survive component unmounts, screen transitions, and app backgrounding.
- **`SessionStateService` as state bus** — A single source of truth for recording state. It emits both a custom listener pattern and `DeviceEventEmitter` events so both services and React components can subscribe.
- **`RecordingContext`** — Bridges the non-React `SessionStateService` into React's render cycle via a `useState` + service listener pattern.
- **Serial AI Queue** — `OfflineService` chains all transcription tasks on a single `Promise` chain, preventing concurrent Whisper loads that would exhaust device RAM.

---

## 4. Directory Structure

```
mobile/
├── App.tsx                     # Root component, providers, navigator
├── index.js                    # RN entry point
├── package.json
├── src/
│   ├── assets/                 # Static assets (images, fonts)
│   ├── components/
│   │   ├── MeetMindComponents.tsx  # Shared UI components
│   │   ├── RecordingBanner.tsx     # Persistent global status banner
│   │   └── ThemeLogo.tsx           # Theme-aware logo wrapper
│   ├── config/
│   │   └── keys.ts             # API keys (Google, Groq, OpenRouter)
│   ├── context/
│   │   ├── RecordingContext.tsx    # React context for session state
│   │   └── ThemeContext.tsx        # React context for app theme
│   ├── screens/
│   │   ├── LandingScreen.tsx       # Splash / boot screen
│   │   ├── HomeScreen.tsx          # Session list dashboard
│   │   ├── RecordingScreen.tsx     # Active recording capture screen
│   │   ├── SessionScreen.tsx       # Session review (summary/outline/transcript)
│   │   └── SettingsScreen.tsx      # App configuration
│   ├── services/
│   │   ├── RecordingManager.ts     # Master recording orchestrator (singleton)
│   │   ├── AudioService.ts         # Native audio capture wrapper (singleton)
│   │   ├── OfflineService.ts       # On-device transcription + summarization (singleton)
│   │   ├── StorageService.ts       # Persistence, encryption (singleton)
│   │   ├── SessionStateService.ts  # Global state machine + event bus (singleton)
│   │   ├── NotificationService.ts  # Foreground service notification (singleton)
│   │   ├── ApiService.ts           # Server/cloud HTTP endpoints (singleton)
│   │   └── MediaPipeService.ts     # Local LLM integration (stub)
│   ├── summarizer/
│   │   ├── HybridSummarizer.ts     # Cloud → Local summarization cascade
│   │   ├── LocalEngine.ts          # TextRank statistical summarizer
│   │   └── index.ts                # Re-export
│   ├── theme/
│   │   └── colors.ts               # LIGHT_COLORS and DARK_COLORS palettes
│   ├── types/
│   │   ├── react-native-keep-awake.d.ts
│   │   └── whisper.rn.d.ts
│   └── utils/
│       └── typography.ts           # normalize() font scaling utility
├── android/                    # Android native project
└── ios/                        # iOS native project
```

---

## 5. Application Entry Point

### `index.js`
Standard React Native entry point. Registers the `App` component with `AppRegistry` and handles the Notifee headless background task for notification button events when the app is killed.

### `App.tsx`
Root component. Composes the full provider tree and defines the navigation stack.

**Provider hierarchy (outermost → innermost):**
```
SafeAreaProvider
  └── ThemeProvider          (theme state)
      └── PaperProvider      (Material Design)
          └── RecordingProvider  (session state)
              └── NavigationContainer
                  ├── Stack.Navigator
                  │   ├── Landing
                  │   ├── Home
                  │   ├── Settings
                  │   ├── Session
                  │   └── Recording
                  └── RecordingBanner  (absolute overlay, always mounted)
```

**Navigation stack:**

| Route Name | Screen | Initial Route |
|---|---|---|
| `Landing` | `LandingScreen` | ✅ Yes |
| `Home` | `HomeScreen` | |
| `Settings` | `SettingsScreen` | |
| `Session` | `SessionScreen` | |
| `Recording` | `RecordingScreen` | |

All screens use `headerShown: false` (custom headers implemented per screen).

---

## 6. Screens

### 6.1 LandingScreen

**File:** `src/screens/LandingScreen.tsx`  
**Purpose:** Animated splash screen displayed at app launch for 2.5 seconds before automatically navigating to `Home`.

**Behavior:**
- On mount: Runs two parallel animations — a spring scale-in (`0.8 → 1.0`) and an opacity fade-in (`0 → 1`, 800ms)
- After 2500ms, calls `navigation.replace('Home')`

**Functions:**

| Name | Signature | Description |
|---|---|---|
| `LandingScreen` | `() => JSX.Element` | Root functional component |

---

### 6.2 HomeScreen

**File:** `src/screens/HomeScreen.tsx`  
**Purpose:** Main dashboard showing all recorded sessions as a scrollable list and a primary CTA to start a new recording.

**State:**
| State | Type | Description |
|---|---|---|
| `sessions` | `Session[]` | All sessions loaded from storage |
| `isResuming` | `boolean` | Whether the "resume pending" action is in progress |
| `alertVisible` / `alertConfig` | custom alert state | Custom modal alert |

**Functions:**

| Name | Signature | Description |
|---|---|---|
| `HomeScreen` | `() => JSX.Element` | Root screen component |
| `loadSessions` | `async () => void` | Fetches all sessions from AsyncStorage, sorts newest-first, sets state |
| `handleResume` | `async () => void` | Calls `OfflineService.resumeAllPending()` to re-trigger summarization for stuck sessions |
| `StatItem` | `({ val, label, colors }) => JSX` | Small inline stat display component |
| `SessionCard` | `({ session, onPress, colors }) => JSX` | Card displaying session date, title (extracted from summary), duration, and status badge |
| `getTitle` (inside `SessionCard`) | `() => string` | Extracts the first meaningful non-generic line from the AI summary as a card title |

**Key behavior:**
- Refreshes on every focus event via `useIsFocused()`
- Shows a "Pending Analyses" banner if any session has a transcript but no summary
- Tapping a session card navigates to `Session` screen

---

### 6.3 RecordingScreen

**File:** `src/screens/RecordingScreen.tsx`  
**Purpose:** The active recording capture screen — timer, animated waveform, live transcript, and record/stop controls.

**State:**
| State | Type | Description |
|---|---|---|
| `transcript` | `string` | Full transcript text polled from storage/API |
| `displayedTranscript` | `string` | Progressively revealed text (typing animation) |
| `alertVisible` / `alertConfig` | alert state | Custom dialog |
| `waveAnims` | `Animated.Value[]` | 10 animated values for waveform bars |

**Functions:**

| Name | Signature | Description |
|---|---|---|
| `RecordingScreen` | `() => JSX.Element` | Root screen component |
| `fmtTime` | `(sec: number) => string` | Formats seconds as `MM:SS` string |
| `startRecording` | `async () => void` | Creates session in storage, requests notification permission (Android 13+), activates KeepAwake, delegates to `RecordingManager.startRecording()` |
| `stopRecording` | `async () => void` | Calls `RecordingManager.stopRecording()`, deactivates KeepAwake, navigates to `Session` screen |

**Effects:**
| Effect | Trigger | Description |
|---|---|---|
| Waveform animation | `isRecording` changes | Randomly animates 10 bars via `Animated.sequence` at 300ms intervals |
| Transcript polling | `isRecording && session_id` exists | Polls transcript every 5 seconds from `StorageService` (offline) or `ApiService` (online) |
| Back press guard | Navigation `beforeRemove` event | When recording is active, intercepts back press and shows dialog with "Keep Recording" or "Stop & Leave" options |
| `RECORDING_STOPPED` listener | `DeviceEventEmitter` | Navigates to Session screen when `RecordingManager` emits stop event |
| Typing effect | `transcript` vs `displayedTranscript` | Appends one character every 30ms for a typewriter effect |

---

### 6.4 SessionScreen

**File:** `src/screens/SessionScreen.tsx`  
**Purpose:** Full session review screen with tabbed navigation (Summary / Outline / Transcript), audio player, search, delete, and PDF export.

**State:**
| State | Type | Description |
|---|---|---|
| `transcript` | `string` | Full raw transcript |
| `summary` | `string` | AI-generated summary (markdown) |
| `session` | `Session` | Full session object |
| `status` | `{stage, progress, ...}` | Processing progress |
| `activeTab` | `0\|1\|2` | Active tab index |
| `isPlaying` | `boolean` | Audio playback state |
| `progress` / `currentTime` / `duration` | `number` | Playback state |
| `searchQuery` | `string` | Transcript search filter |
| `selectedSections` | `string[]` | PDF sections to include |

**Functions:**

| Name | Signature | Description |
|---|---|---|
| `SessionScreen` | `() => JSX.Element` | Root screen component |
| `fetchData` | `async () => void` | Loads session from localStorage and optionally from API (online mode), updates all state. Runs every 3 seconds on an interval. |
| `renderMarkdownToHtml` | `(md: string) => string` | Converts markdown text to HTML string for PDF embedding |
| `handleShareRequest` | `() => void` | Opens multi-select dialog to choose PDF sections |
| `handleShare` | `async () => void` | Builds full HTML document, calls `generatePDF()`, then opens native share sheet with `RNShare.open()` |
| `handleDelete` | `async () => void` | Shows confirmation dialog; on confirm calls `StorageService.deleteSession()` and navigates back |
| `formatTime` | `(sec: number) => string` | Formats seconds as `MM:SS` |
| `seek` | `async (offset: number) => void` | Seeks audio player by ±`offset` seconds |
| `onPlayPause` | `async () => void` | Toggles audio playback; verifies file exists before playing; attaches playback listener for progress tracking |
| `renderAudioPlayer` | `() => JSX.Element` | Renders the audio player widget with progress bar and controls |
| `renderSummaryTab` | `() => JSX.Element` | Renders AI summary + optional progress card |
| `renderOutlineTab` | `() => JSX.Element` | Renders markdown outline or placeholder |
| `renderTranscriptTab` | `() => JSX.Element` | Renders searchable raw transcript with speaker label |

---

### 6.5 SettingsScreen

**File:** `src/screens/SettingsScreen.tsx`  
**Purpose:** App configuration — theme, encryption, AI model management, and server URL.

**State:**
| State | Type | Description |
|---|---|---|
| `ip` | `string` | Server IP address for online mode |
| `isOffline` | `boolean` | Toggle between offline (on-device) and online (server) mode |
| `isEncrypted` | `boolean` | Enable transcript encryption at rest |
| `whisperModelPath` | `string` | Path to Whisper GGML model file |
| `summaryModelPath` | `string` | Path to local LLM model file |
| `isDownloadingWhisper` / `isDownloadingSummary` | `boolean` | Download in progress flags |
| `downloadProgress` | `number` | Download percent (0–100) |

**Functions:**

| Name | Signature | Description |
|---|---|---|
| `SettingsScreen` | `({ navigation }) => JSX.Element` | Root screen component |
| `loadSettings` | `async () => void` | Loads persisted settings into component state |
| `pickFile` | `async (type: 'summary' \| 'whisper') => void` | Opens `DocumentPicker` for user to select a model file; copies it to the caches directory and updates path state |
| `downloadModel` | `async (type: 'whisper' \| 'summary') => void` | Downloads Whisper model from HuggingFace or LLM model from Google Drive using `RNFS.downloadFile()` with progress tracking |
| `saveSettings` | `async () => void` | Persists all settings to `StorageService` and updates `ApiService` base URL |
| `SettingRow` | `({ label, value, desc, isInput, children }) => JSX` | Reusable settings row component rendered inline |

**Model sources:**
- Whisper model: `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin`
- LLM summary model: Google Drive (ID: `1CIWtimFG3VvuqW29RNDNmgVKgA3wEZcK`)

---

## 7. Services Layer

All services follow the **Singleton pattern** — they export a single pre-instantiated instance via `export default ClassName.getInstance()`.

### 7.1 RecordingManager

**File:** `src/services/RecordingManager.ts`  
**Purpose:** The master orchestrator for the entire recording lifecycle. Owns all recording state and runs timers outside of React. Screens only call its public API — they never touch `AudioService` directly.

**Private State:**
| Property | Type | Description |
|---|---|---|
| `_isRecording` | `boolean` | Whether the session is active |
| `_isPaused` | `boolean` | Whether the session is paused |
| `_sessionId` | `string \| null` | Current session ID |
| `_chunks` | `string[]` | Array of recorded audio chunk file paths |
| `_startTime` | `number` | Wall-clock time when recording (or resume) started |
| `_elapsedSec` | `number` | Total elapsed seconds (accounts for pauses) |
| `_pausedAtSec` | `number` | Elapsed seconds at time of pause |
| `_notifTimer` | `NodeJS.Timer \| null` | 1-second interval for notification + elapsed updates |
| `_chunkTimer` | `NodeJS.Timer \| null` | 30-second interval for audio chunk splitting |

**Public API:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => RecordingManager` | Returns the global singleton; sets up notification action listeners on first call |
| `isRecording` _(getter)_ | `boolean` | Whether actively recording |
| `isPaused` _(getter)_ | `boolean` | Whether paused |
| `sessionId` _(getter)_ | `string \| null` | Active session ID |
| `chunks` _(getter)_ | `string[]` | Copy of current chunk paths |
| `startTime` _(getter)_ | `number` | Epoch ms when current segment started |
| `startRecording` | `async (sessionId: string) => Promise<boolean>` | Starts `AudioService`, initializes timers: `_notifTimer` (1s, updates notification + elapsed) and `_chunkTimer` (30s, splits audio chunks). Emits `RECORDING_STARTED`. Returns `false` on failure. |
| `stopRecording` | `async () => Promise<void>` | Stops timers, stops audio, triggers upload/transcription of all chunks, merges audio, saves final duration. Emits `RECORDING_STOPPED`. |
| `pauseRecording` | `async () => Promise<void>` | Stops audio, saves current chunk path, freezes elapsed counter, updates notification. Emits `RECORDING_PAUSED`. |
| `resumeRecording` | `async () => Promise<void>` | Restarts `AudioService`, resets `_startTime` (continuing from `_pausedAtSec`), updates notification. Emits `RECORDING_RESUMED`. |

**Private Methods:**

| Method | Description |
|---|---|
| `_setupNotifActions()` | Registers permanent `DeviceEventEmitter` listeners for `NOTIFICATION_STOP`, `NOTIFICATION_PAUSE`, `NOTIFICATION_RESUME` buttons |
| `_handleChunk()` | Called every 30s — stops audio, saves path, triggers `OfflineService.processChunk()` or `ApiService.uploadChunk()`, restarts audio |
| `_clearTimers()` | Clears both `_notifTimer` and `_chunkTimer` |
| `fmt(sec)` | Module-level helper: formats seconds as `MM:SS` |

**DeviceEmitter Events:**
| Event | When Emitted |
|---|---|
| `RECORDING_STARTED` | After successful start |
| `RECORDING_STOPPED` | After stop completes |
| `RECORDING_PAUSED` | After pause |
| `RECORDING_RESUMED` | After resume |

---

### 7.2 AudioService

**File:** `src/services/AudioService.ts`  
**Purpose:** Thin wrapper around `react-native-audio-record`. Handles audio initialization, permission requests, and file path management.

**Audio Config:**
```
sampleRate: 16000 Hz
channels:   1 (mono)
bitsPerSample: 16
audioSource: 1 (MIC, configurable)
format: WAV
```

**Private State:**
| Property | Type | Description |
|---|---|---|
| `isRecording` | `boolean` | Internal recording guard |

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => AudioService` | Singleton accessor |
| `requestPermission` | `async () => Promise<boolean>` | Requests `RECORD_AUDIO` permission on Android. Returns `true` on iOS always. |
| `requestBatteryOptimizationExemption` | `async () => void` | Opens system settings for battery optimization exemption (Android). Uses `Linking.openSettings()`. |
| `startRecording` | `async (filename: string, source?: number) => Promise<string \| null>` | Initializes `AudioRecord` with a unique timestamped filename (`{filename}_{Date.now()}.wav`), starts recording. Returns `"started"` on success, `null` on failure. |
| `stopRecording` | `async () => Promise<string \| null>` | Calls `AudioRecord.stop()`. Returns the file path if was recording, otherwise `null`. |
| `reset` | `async () => void` | Aggressively resets the native audio engine (stops, waits 100ms). |
| `mergeAudioChunks` | `async (sid: string, chunks: string[]) => Promise<string \| null>` | For single chunk: returns path directly with `file://` prefix. For multiple: FFmpeg merge is currently **disabled** — returns the first chunk path as fallback. |

**Private Methods:**

| Method | Description |
|---|---|
| `init(filename, source)` | Calls `AudioRecord.init()` with the audio options config |

---

### 7.3 OfflineService

**File:** `src/services/OfflineService.ts`  
**Purpose:** Manages all on-device AI processing: Whisper transcription of audio chunks and triggering of the summarization pipeline. Uses a serial promise chain to avoid concurrent RAM exhaustion.

**Private State:**
| Property | Type | Description |
|---|---|---|
| `isSummarizing` | `Set<string>` | Session IDs currently being summarized (dedup guard) |
| `whisperContext` | `any` | Cached Whisper native context (released after each chunk) |
| `aiTaskPromise` | `Promise<void>` | The serial task chain — all tasks are `.then()`-chained onto this |

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => OfflineService` | Singleton accessor |
| `processChunk` | `async (sessionId: string, filePath: string, isFinal?: boolean) => Promise<void>` | Enqueues a transcription task in the serial chain. Only sets `PROCESSING` state for the final chunk (intermediate chunks transcribe silently to not disturb the recording UI). After the final chunk, checks if all chunks are processed and triggers summarization. |
| `triggerSummary` | `async (sessionId: string) => Promise<void>` | Runs `HybridSummarizer.summarize()` on the session transcript. Updates session with summary/outline and sets state to `READY`. Handles errors by marking session `done` to prevent stuck UI. |
| `resumeAllPending` | `async () => Promise<number>` | Scans all sessions; re-queues summarization for sessions with transcripts but no summaries; marks as `done` sessions with no transcript at all. Returns count of actions taken. |

**Private Methods:**

| Method | Description |
|---|---|
| `getWhisper(modelPath)` | Initializes (or returns cached) Whisper context from the GGML model file |
| `releaseWhisper()` | Releases native Whisper context to free RAM |
| `processChunkInternal(sessionId, filePath, isFinal)` | Core transcription logic: loads model, transcribes WAV file with `{ maxThreads: 4, language: 'en', beamSize: 5, bestOf: 5 }`, applies hallucination filter, appends timestamped transcript to session, releases Whisper |

**Hallucination Filter:**
Detected phrases that are silently discarded: `[BLANK_AUDIO]`, `[MUSIC PLAYING]`, `[SOUND]`, `(wind howling)`, `Thank you.`, `Thanks for watching.`, `Subtitle by`, `www.`, `Subscribe`

---

### 7.4 StorageService

**File:** `src/services/StorageService.ts`  
**Purpose:** All persistent data access. Wraps AsyncStorage with a clean `Session` data model, transparent encryption/decryption, and file system utilities.

**Storage Keys:**
- `@sessions` — JSON array of `Session` objects
- `@settings` — JSON settings object

**Interfaces:**

```typescript
interface Session {
  id: string;              // Unique ID (timestamp string)
  date: number;            // Unix timestamp (seconds)
  status: 'recording' | 'processing' | 'done';
  chunks: number;          // Total chunks recorded
  processedChunks?: number;// Chunks that have been transcribed
  preview?: string;        // Short preview text (≤70 chars)
  transcript?: string;     // Full timestamped transcript
  summary?: string;        // AI-generated summary (markdown)
  outline?: string;        // AI-generated outline (markdown)
  duration?: number;       // Duration in seconds
  audioPath?: string;      // Path to merged audio file
  isEncrypted?: boolean;   // Whether this session is encrypted on disk
}
```

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => StorageService` | Singleton accessor |
| `saveSession` | `async (session: Session) => Promise<void>` | Upserts session. If encryption is enabled, encrypts transcript/summary/outline before writing. If existing session is encrypted, decrypts first to merge fields safely. |
| `getSessions` | `async () => Promise<Session[]>` | Returns all sessions, transparently decrypted. Sorted implicit (newest first via `unshift` on save). |
| `getSession` | `async (id: string) => Promise<Session \| undefined>` | Returns a single decrypted session by ID |
| `deleteSession` | `async (id: string) => Promise<void>` | Removes session from array and persists |
| `clearAll` | `async () => Promise<void>` | Removes all session data |
| `fileExists` | `async (path: string) => Promise<boolean>` | Checks if a file exists at the given path using `RNFS.exists()` |
| `getSettings` | `async () => Promise<Settings>` | Returns app settings with defaults: `{ isOffline: true, isEncrypted: false, modelPath: '', whisperModelPath: '', preferredAudioSource: 1, theme: 'light' }` |
| `saveSettings` | `async (settings: Settings) => Promise<void>` | Persists settings object |

**Private Methods (Encryption):**

| Method | Description |
|---|---|
| `encrypt(text)` | XOR-ciphers text with `ENCRYPTION_KEY`, then hex-encodes each character as 4-digit hex |
| `decrypt(hex)` | Decodes 4-digit hex values, XOR-deciphers with `ENCRYPTION_KEY` |

> ⚠️ **Note:** The XOR cipher is lightweight, not cryptographically secure. Suitable for casual privacy, not for sensitive data protection. For production, native Keychain/Keystore storage would be recommended.

---

### 7.5 SessionStateService

**File:** `src/services/SessionStateService.ts`  
**Purpose:** The central state machine for recording lifecycle state. Notifies all subscribers (both service-layer and React-layer via `RecordingContext`) of state changes.

**State Type:**
```typescript
type RecordingState =
    | 'IDLE'        // No active session
    | 'RECORDING'   // Actively capturing audio
    | 'UPLOADING'   // Uploading chunks to server (online mode)
    | 'PROCESSING'  // Transcribing or summarizing
    | 'READY'       // Processing complete, session ready to view
    | 'ERROR'       // An error occurred
    | 'STOPPED';    // Recording was stopped (transitional)
```

**SessionSnapshot interface:**
```typescript
interface SessionSnapshot {
    session_id: string | null;
    state: RecordingState;
    elapsed_time_sec: number;   // Updated every second during recording
    progress_pct: number | null;
    stage: string | null;        // Sub-stage label (e.g., "Transcribing")
    message: string;
    start_time: number | null;
    audio_duration_captured: number;
    last_checkpoint_time: number | null;
}
```

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => SessionStateService` | Singleton accessor |
| `on` | `(event: 'change', listener: Listener) => this` | Adds a subscriber |
| `off` | `(event: 'change', listener: Listener) => this` | Removes a subscriber |
| `startSession` | `(sessionId: string) => void` | Transitions to `RECORDING` state, resets snapshot |
| `setState` | `(state: RecordingState, stage?: string \| null, message?: string) => void` | Updates state and optional stage/message |
| `setProgress` | `(pct: number) => void` | Updates `progress_pct` |
| `setStage` | `(stage: string) => void` | Updates `stage` and `message` |
| `updateElapsed` | `(sec: number) => void` | Updates elapsed time only (called every second by `RecordingManager`) |
| `setError` | `(reason: string) => void` | Transitions to `ERROR` state |
| `stopSession` | `() => void` | Transitions to `STOPPED` state |
| `resetSession` | `() => void` | Resets to `IDLE` default snapshot |
| `getSnapshot` | `() => SessionSnapshot` | Returns a copy of current snapshot |
| `isRecording` | `() => boolean` | Returns `true` when state is `RECORDING` |

**Private Methods:**

| Method | Description |
|---|---|
| `_emit()` | Calls all registered listeners with current snapshot AND emits `SESSION_STATE_CHANGE` via `DeviceEventEmitter` |
| `_defaultMessage(state, stage)` | Maps state + stage to a human-readable default message string |

---

### 7.6 NotificationService

**File:** `src/services/NotificationService.ts`  
**Purpose:** Manages the Android foreground service notification that keeps the recording alive in the background and provides action buttons (Pause/Resume/Stop).

**Channel Config:**
- ID: `recording`
- Name: `Recording Service`
- Importance: `HIGH`
- Vibration: `false`

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => NotificationService` | Singleton accessor |
| `displayRecordingNotification` | `async (timerStr: string, isPaused?: boolean) => Promise<void>` | Shows/updates the notification. `timerStr` is the elapsed time. `isPaused` toggles the action button between Pause and Resume. Uses `asForegroundService: true` with `foregroundServiceTypes: [FOREGROUND_SERVICE_TYPE_MICROPHONE]`. |
| `stopNotification` | `async () => Promise<void>` | Calls `notifee.stopForegroundService()` and `notifee.cancelNotification('recording_status')` |

**Private Methods:**

| Method | Description |
|---|---|
| `createChannel()` | Creates the Android notification channel on service init |

**Notification Action Mapping:**
| Button Pressed | `pressAction.id` | `DeviceEventEmitter` Event |
|---|---|---|
| Pause / Resume | `'pause'` / `'resume'` | `NOTIFICATION_PAUSE` / `NOTIFICATION_RESUME` |
| Stop | `'stop'` | `NOTIFICATION_STOP` |

---

### 7.7 ApiService

**File:** `src/services/ApiService.ts`  
**Purpose:** HTTP client for the optional **online server mode** where audio chunks are uploaded to a backend server for server-side transcription.

**Default Base URL:** `http://10.163.77.68:5000`

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `getInstance` | `() => ApiService` | Singleton accessor |
| `setBaseUrl` | `(url: string) => void` | Updates base URL, ensures `http://` prefix and no trailing slash |
| `getBaseUrl` | `() => string` | Returns current base URL |
| `createSession` | `async () => Promise<string>` | `POST /sessions/create` — Returns `session_id` from server |
| `uploadChunk` | `async (sessionId: string, filePath: string) => Promise<void>` | `POST /sessions/{id}/chunk` — Uploads audio file as `multipart/form-data` |
| `stopSession` | `async (sessionId: string) => Promise<void>` | `POST /sessions/{id}/stop` — Signals server to finalize processing |
| `getTranscript` | `async (sessionId: string) => Promise<string>` | `GET /sessions/{id}` — Returns transcript from server |
| `getSummary` | `async (sessionId: string) => Promise<string>` | `GET /sessions/{id}/summary` — Returns summary from server |
| `getSessionStatus` | `async (sessionId: string) => Promise<any>` | `GET /sessions/{id}/status` — Returns `{stage, progress}` from server |

---

### 7.8 MediaPipeService

**File:** `src/services/MediaPipeService.ts`  
**Purpose:** Stub/placeholder for a local LLM integration (MediaPipe-based). Called by `HybridSummarizer` as the third-to-last fallback before falling back to statistical summarization.

> **Note:** This service is currently a stub. The actual MediaPipe implementation has not been completed. `HybridSummarizer` handles its failures gracefully.

---

## 8. Summarizer Layer

### 8.1 HybridSummarizer

**File:** `src/summarizer/HybridSummarizer.ts`  
**Purpose:** Cascading summarization engine that tries cloud providers in order of daily quota availability, then falls back to a local LLM, then to statistical TextRank.

**Cascade Order:**
```
Google Gemini (1500/day)
    → Groq / LLaMA-3.3-70B (1000/day)
        → OpenRouter / GPT-3.5-Turbo (500/day)
            → Local LLM via MediaPipeService
                → LocalEngine (TextRank, offline, unlimited)
```

**Interfaces:**
```typescript
interface SummaryResult {
    summary: string;    // [SUMMARY]...[/SUMMARY] block
    outline: string;    // [OUTLINE]...[/OUTLINE] block
    source: string;     // Which provider was used
}

interface ProviderState {
    key: string;      // API key
    url: string;      // Endpoint URL
    limit: number;    // Daily request limit
    used: number;     // Requests used today
    lastReset: number;// Epoch ms of last daily reset
}
```

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `summarize` | `async (text: string) => Promise<SummaryResult>` | Main entry. Checks in-memory cache first (hash-keyed, 24h TTL). Then tries each provider in order. Falls back to local LLM then TextRank. |
| `getStats` | `() => { name, used, limit, remaining, resetIn }[]` | Returns quota usage stats for all providers |

**Private Methods:**

| Method | Description |
|---|---|
| `getPrompt(text)` | Builds the structured prompt requesting `[SUMMARY]` and `[OUTLINE]` tagged sections from the transcript |
| `tryOnline(text)` | Dispatches the request to `this.currentProvider` (Google, Groq, or OpenRouter). Returns `null` on failure or quota exhaustion (auto-resets daily counter after 24h). |
| `parseResponse(raw)` | Extracts `[SUMMARY]...[/SUMMARY]` and `[OUTLINE]...[/OUTLINE]` from raw AI response using regex |
| `simpleHash(str)` | Produces a numeric hash of a string for cache key generation |

---

### 8.2 LocalEngine

**File:** `src/summarizer/LocalEngine.ts`  
**Purpose:** Fully offline, statistical TextRank summarizer. No AI, no network. Used as the final fallback.

**Algorithm:** Term-frequency sentence scoring. Sentences are extracted, scored by the average frequency of their non-stop-words, and the top 30% are selected and re-ordered by position.

**Public Methods:**

| Method | Signature | Description |
|---|---|---|
| `summarize` | `(text: string, ratio?: number) => string` | Returns the most important `ratio` fraction of sentences (default 30%). Returns original text if ≤3 sentences. |

**Private Methods:**

| Method | Description |
|---|---|
| `splitSentences(text)` | Splits on sentence-ending punctuation, filters tokens shorter than 10 chars |
| `getWordFrequency(text)` | Builds term frequency map ignoring common stop words and words < 4 chars |
| `scoreSentence(sentence, wordFreq)` | Scores sentence by average word frequency of its content words |

---

## 9. Context Providers

### 9.1 RecordingContext

**File:** `src/context/RecordingContext.tsx`  
**Purpose:** Bridges the non-React `SessionStateService` into React's hooks system so components can reactively re-render on recording state changes.

**Context Value:**
```typescript
interface RecordingContextType {
    session: SessionSnapshot;    // Current snapshot from SessionStateService
    isRecording: boolean;        // Shorthand: session.state === 'RECORDING'
}
```

**Components/Hooks:**

| Export | Description |
|---|---|
| `RecordingProvider` | Subscribes to `SessionStateService.on('change')` and updates local state. Provides the context value. |
| `useRecordingSession()` | Hook that returns the current `RecordingContextType` |

**Subscription lifecycle:** `useEffect` with `SessionStateService.on('change', handler)` on mount, `off('change', handler)` on unmount.

---

### 9.2 ThemeContext

**File:** `src/context/ThemeContext.tsx`  
**Purpose:** Provides theme state (light/dark) to the entire application, persisting user preference to `StorageService`.

**Context Value:**
```typescript
interface ThemeContextType {
    theme: 'light' | 'dark';
    colors: typeof LIGHT_COLORS;   // Full color palette for current theme
    isDark: boolean;
    toggleTheme: () => void;
    setTheme: (theme: ThemeType) => void;
}
```

**Components/Hooks:**

| Export | Description |
|---|---|
| `ThemeProvider` | Loads theme preference from settings on mount. Falls back to system color scheme. Persists changes via `StorageService.saveSettings()`. |
| `useAppTheme()` | Hook — throws if called outside `ThemeProvider` |

---

## 10. Components

### 10.1 RecordingBanner

**File:** `src/components/RecordingBanner.tsx`  
**Purpose:** A globally mounted absolute-position banner at the bottom of the screen. Visible across all screens during active recording, processing, and completion states.

**Visibility:** Renders `null` when `state === 'IDLE'` or `state === 'STOPPED'`.

**State-to-display mapping:**
| State | Icon | Background | Behavior on Tap |
|---|---|---|---|
| `RECORDING` | Pulsing red dot | `#1A1A2E` | Navigate to `Recording` screen |
| `UPLOADING` / `PROCESSING` | Activity spinner | `#1A1A2E` | Navigate to `Session` screen |
| `READY` | Green dot | `#003B1A` | Navigate to `Session` screen + reset state |
| `ERROR` | Red dot | `#3B0000` | Reset session state |

**Animations:** The recording dot pulses via `Animated.loop` (opacity 1 → 0.2 → 1 at 600ms each).

---

### 10.2 MeetMindComponents

**File:** `src/components/MeetMindComponents.tsx`  
**Purpose:** Library of shared UI components used across screens.

**Exported Components:**

| Component | Props | Description |
|---|---|---|
| `TabSwitcher` | `{ tabs, activeTab, onChange }` | Horizontal tab navigation bar with animated active indicator |
| `CustomAlert` | `{ visible, title, message, actions, onClose }` | Styled modal alert dialog replacing the native `Alert.alert()` |
| `MultiSelectAlert` | `{ visible, title, message, options, selectedIds, onToggle, onShare, onCancel }` | Modal with multi-select checkboxes (for PDF section selection) |
| `AIChatButton` | `{ onPress }` | Floating AI chat action button |
| `SpeakerCircle` | `{ name, color }` | Circular speaker avatar with initials |
| `MarkdownView` | `{ content }` | Renders markdown text as formatted React Native `Text` components |

---

### 10.3 ThemeLogo

**File:** `src/components/ThemeLogo.tsx`  
**Purpose:** Renders the appropriate app logo based on current theme (light/dark).

---

## 11. Data Models & Types

### Session

The core data entity persisted in AsyncStorage:

```typescript
interface Session {
    id: string;               // Timestamp-based unique ID (e.g., "1709136000000")
    date: number;             // Unix timestamp in seconds
    status: 'recording' | 'processing' | 'done';
    chunks: number;           // Total audio chunks recorded
    processedChunks?: number; // Number of chunks transcribed
    preview?: string;         // ≤70 char preview for list display
    transcript?: string;      // Full timestamped transcript text (may be encrypted on disk)
    summary?: string;         // AI markdown summary (may be encrypted on disk)
    outline?: string;         // AI markdown outline (may be encrypted on disk)
    duration?: number;        // Total duration in seconds
    audioPath?: string;       // file:// URI to the final merged audio file
    isEncrypted?: boolean;    // True if encrypted fields are XOR-encrypted on disk
}
```

### App Settings

```typescript
interface Settings {
    isOffline: boolean;           // true: on-device Whisper; false: upload to server
    isEncrypted: boolean;         // Encrypt transcripts at rest
    modelPath: string;            // Path to local LLM/Gemma model file
    whisperModelPath: string;     // Path to Whisper GGML .bin model file
    preferredAudioSource?: number;// Android AudioSource constant (default: 1 = MIC)
    theme?: 'light' | 'dark';
}
```

### SessionSnapshot

Emitted by `SessionStateService` on every state change (see §7.5 for full definition).

### RecordingState

State machine enum: `'IDLE' | 'RECORDING' | 'UPLOADING' | 'PROCESSING' | 'READY' | 'ERROR' | 'STOPPED'`

---

## 12. Configuration

### `src/config/keys.ts`
Holds hardcoded API keys for cloud summarization:
- `google` — Google Gemini API key
- `groq` — Groq API key  
- `openrouter` — OpenRouter API key

> ⚠️ **Security Warning:** API keys are currently hardcoded in source. For production, these should be loaded via environment variables, a secrets manager, or a backend proxy.

### `metro.config.js`
Standard Metro bundler configuration. No custom plugins.

### `babel.config.js`
Uses `@react-native/babel-preset`.

### `tsconfig.json`
Extends `@react-native/typescript-config`.

### `patches/`
One patch applied via `patch-package` — likely a fix for `react-native-html-to-pdf`.

---

## 13. Implementation Flow — Key Processes

### 13.1 Recording Flow

```
User taps "RECORD" on RecordingScreen
    │
    ├─► 1. Request POST_NOTIFICATIONS permission (Android 13+)
    ├─► 2. Generate session ID = Date.now().toString()
    ├─► 3. StorageService.saveSession({ id, status: 'processing', ... })
    ├─► 4. If online: ApiService.createSession() → server session
    ├─► 5. KeepAwake.activate()
    └─► 6. RecordingManager.startRecording(sessionId)
              │
              ├─► AudioService.startRecording(sessionId)
              │     ├─ Request RECORD_AUDIO permission
              │     ├─ Init AudioRecord (16kHz, mono, 16bit WAV)
              │     └─ AudioRecord.start()
              │
              ├─► SessionStateService.startSession(sessionId)  → state: RECORDING
              │
              ├─► _notifTimer starts (every 1s):
              │     ├─ Compute elapsed = pausedAtSec + (now - startTime)
              │     ├─ SessionStateService.updateElapsed(elapsed)
              │     └─ NotificationService.displayRecordingNotification(timer, false)
              │
              └─► _chunkTimer starts (every 30s):
                    └─ RecordingManager._handleChunk()
                          ├─ AudioService.stopRecording() → chunk file path
                          ├─ _chunks.push(filePath)
                          ├─ StorageService.saveSession({ chunks: count })
                          ├─ If offline: OfflineService.processChunk(sid, filePath)
                          │   (transcribes silently in background)
                          └─ AudioService.startRecording(sid)  ← restarts for next chunk
```

---

### 13.2 Offline Transcription Flow

```
OfflineService.processChunk(sessionId, filePath, isFinal)
    │
    └─► Queued in aiTaskPromise serial chain
           │
           └─► processChunkInternal(sessionId, filePath, isFinal)
                   │
                   ├─► StorageService.getSettings() → whisperModelPath
                   ├─► getWhisper(modelPath) → initWhisper({ filePath: modelPath })
                   ├─► context.transcribe(filePath, {
                   │       maxThreads: 4, language: 'en',
                   │       beamSize: 5, bestOf: 5
                   │   })
                   ├─► Hallucination filter (discard garbage output)
                   ├─► Apply [MM:SS] timestamp prefix
                   ├─► StorageService.saveSession({ transcript: appended, processedChunks: n+1 })
                   └─► releaseWhisper()  ← free native RAM after every chunk
```

---

### 13.3 Summarization Flow

```
OfflineService.triggerSummary(sessionId)
    │
    ├─► Guard: isSummarizing.has(sessionId) → return if already running
    ├─► StorageService.getSession(sessionId) → check transcript exists, summary doesn't
    ├─► releaseWhisper()  ← free RAM before running LLM
    ├─► SessionStateService.setState('PROCESSING', 'Summarizing…')
    │
    └─► HybridSummarizer.summarize(transcript)
              │
              ├─► Cache check (simpleHash key, 24h TTL)
              │
              ├─► Try providers in order: ['google', 'groq', 'openrouter']
              │     │
              │     └─► tryOnline(text):
              │           ├─ Check daily quota (not exceeded)
              │           ├─ Build structured prompt with [SUMMARY]/[OUTLINE] tags
              │           ├─ POST to provider API
              │           ├─ parseResponse() → extract tagged sections
              │           └─ Return SummaryResult on success, null on failure
              │
              ├─► If all cloud failed → MediaPipeService.generateResponse(prompt)
              │                         (local LLM, currently stub)
              │
              └─► If all failed → LocalEngine.summarize(text)  (TextRank fallback)
    │
    ├─► StorageService.saveSession({ summary, outline, status: 'done', preview })
    └─► SessionStateService.setState('READY', null, 'Session ready!')
         └─► RecordingBanner shows "✅ Ready — Tap to view"
```

---

### 13.4 Session View Flow

```
User taps SessionCard on HomeScreen (or auto-navigated from RecordingScreen)
    │
    └─► SessionScreen mounts, receives { sessionId } route param
           │
           ├─► fetchData() called immediately and every 3 seconds:
           │     ├─ StorageService.getSession(sessionId) → local data
           │     ├─ If online: ApiService.getTranscript(), getSummary(), getSessionStatus()
           │     └─ Compute processing progress from processedChunks/chunks
           │
           ├─► Audio player: AudioRecorderPlayer
           │     ├─ StorageService.fileExists(audioPath) → guard before play
           │     └─ audioRecorderPlayer.startPlayer(path) with progress listener
           │
           └─► Tabs (Summary | Outline | Transcript):
                 ├─ Summary: MarkdownView renders summary; shows progress card if processing
                 ├─ Outline: MarkdownView renders outline
                 └─ Transcript: Filterable via searchQuery; displayed with speaker label
```

---

## 14. State Machine

```mermaid
stateDiagram-v2
    [*] --> IDLE

    IDLE --> RECORDING : RecordingManager.startRecording()
    RECORDING --> RECORDING : updateElapsed() every 1s
    RECORDING --> RECORDING : [PAUSED] pauseRecording()
    RECORDING --> UPLOADING : stopRecording() + online mode
    RECORDING --> PROCESSING : stopRecording() + offline mode

    UPLOADING --> PROCESSING : upload complete
    PROCESSING --> READY : summary generated
    PROCESSING --> ERROR : summarization failed

    READY --> IDLE : user taps banner / resetSession()
    ERROR --> IDLE : user dismisses / resetSession()
    STOPPED --> IDLE : (transitional)
```

---

## 15. Security & Privacy

| Feature | Implementation |
|---|---|
| **Audio stays on device** | In offline mode, audio files never leave the device. Transcription is fully on-device via Whisper. |
| **Transcript encryption** | Optional XOR cipher with hex encoding. Stored encrypted under `@sessions` key. Transparently decrypted on read. |
| **Encryption key** | Hardcoded string `transcriber_secret_key`. In production, should be stored in Android Keystore / iOS Keychain. |
| **API keys** | Hardcoded in `config/keys.ts`. Should be environment-variable or proxy-based in production. |
| **Background permissions** | Uses `FOREGROUND_SERVICE_TYPE_MICROPHONE` (Android 14 requirement) so the OS knows exactly why the background service runs. |
| **Battery optimization** | Prompts user to disable battery optimization via `Linking.openSettings()` to prevent OS from killing the recording service. |

---

## 16. Android-Specific Implementation

| Concern | Implementation |
|---|---|
| **Foreground service** | `@notifee/react-native` with `asForegroundService: true` — keeps recording process alive when app is backgrounded |
| **Foreground service type** | `FOREGROUND_SERVICE_TYPE_MICROPHONE` declared in `AndroidManifest.xml` (required Android 14+) |
| **Notification permission** | Requested at runtime for Android 13+ (`android.permission.POST_NOTIFICATIONS`) |
| **Microphone permission** | `PermissionsAndroid.request(RECORD_AUDIO)` |
| **Audio source** | Configurable via `preferredAudioSource` setting (default: `1` = `MIC`). Can be changed to `7` (VOICE_COMMUNICATION) for meeting clarity. |
| **File paths** | Audio files stored in app-specific cache directory. `file://` prefix treated carefully — stripped for native modules, added for `react-native-audio-recorder-player`. |
| **Headless background** | Notifee registers a headless task in `index.js` to handle notification button presses when the app is process-killed. |
