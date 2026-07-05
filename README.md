# 🎙️ TranscriptAI

[![Language](https://img.shields.io/badge/language-TypeScript-blue.svg)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Stars](https://img.shields.io/github/stars/rajkrish63/Transcriber-Ai.svg)](https://github.com/rajkrish63/Transcriber-Ai/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/rajkrish63/Transcriber-Ai.svg)](https://github.com/rajkrish63/Transcriber-Ai/commits/main)

TranscriptAI is a professional, privacy-focused meeting assistant that records, transcribes, and summarizes audio entirely on-device. Leveraging the power of OpenAI's Whisper and a hybrid summarization engine, it ensures your sensitive meeting data never leaves your phone.

<br />

<div align="center">
  <img src="https://img.shields.io/badge/platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white"/>
  <img src="https://img.shields.io/badge/React_Native-0.73-61DAFB?style=for-the-badge&logo=react&logoColor=white"/>
  <img src="https://img.shields.io/badge/Whisper-on--device-FF6B35?style=for-the-badge&logo=openai&logoColor=white"/>
</div>

---

## ✨ Features

- 🎤 **Background Recording**: High-quality audio capture using Android Foreground Services, even when the screen is off.
- 🧠 **On-Device Transcription**: Fully offline Whisper GGML models for real-time-ish transcription.
- 📝 **AI-Powered Summaries**: Automatic generation of structured meeting summaries and topic outlines.
- 🔁 **Hybrid Summarization Cascade**: Intelligent fallback from high-end cloud models (Gemini, Groq) to local statistical engines (TextRank).
- 🔒 **Transcript Encryption**: Optional XOR encryption for secure on-device storage.
- 📄 **Professional Export**: Share your findings as beautifully formatted PDFs including summary, outline, and transcript.
- 🔍 **Full-Text Search**: Quickly find key moments across all your recorded sessions.
- 🌙 **Adaptive UI**: Full support for both Dark and Light themes.

---

## 🚀 Tech Stack

- **Framework**: React Native 0.73
- **Language**: TypeScript 5.0
- **AI Models**:
  - `whisper.rn` (On-device transcription)
  - `Google Gemini 2.0 Flash` (Primary summarizer)
  - `Groq Llama-3.3-70B` (Fallback summarizer)
  - `OpenRouter GPT-3.5` (Tertiary fallback)
  - `TextRank` (Offline statistical fallback)
- **Local Storage**: AsyncStorage with custom XOR encryption
- **Audio Engine**: `react-native-audio-record`, `react-native-audio-recorder-player`
- **Notifications**: `@notifee/react-native` for foreground service management

---

## 📁 Project Structure

```bash
TranscriptAI/
├── App.tsx                 # Root navigation and providers
├── index.js                # App entry point & Headless task registration
├── src/
│   ├── components/         # Reusable UI elements (Banners, Themes)
│   ├── context/            # React Context for global state (Theme, Recording)
│   ├── screens/            # Application screens (Home, Recording, Session, Settings)
│   ├── services/           # Core logic (Audio, Offline, Storage, Notification)
│   ├── summarizer/         # Hybrid AI summarization engine
│   ├── theme/              # Color palettes and typography
│   └── utils/              # Helper functions
├── android/                # Native Android configuration
└── document/               # Technical documentation and diagrams
```

---

## ⚙️ Installation

Follow these steps to set up the project locally:

1. **Clone the repository**
   ```bash
   git clone https://github.com/rajkrish63/Transcriber-Ai.git
   cd Transcriber-Ai
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Apply patches**
   ```bash
   npx patch-package
   ```

4. **Configure environment variables**
   Copy the example keys file and add your API keys:
   ```bash
   cp src/config/keys.example.ts src/config/keys.ts
   ```
   Edit `src/config/keys.ts` with your Gemini, Groq, and OpenRouter keys.

5. **Run the application**
   Ensure you have an Android emulator running or a physical device connected:
   ```bash
   npx react-native run-android
   ```

---

## 📖 Usage

1. **Download Models**: Upon first launch, go to **Settings → On-Device AI** to download the Whisper (`ggml-base.en.bin`) and optionally the Gemma model.
2. **Start Recording**: Tap the mic icon on the Home screen. The app will record in the background.
3. **Review Transcript**: As you record, a live transcript will appear.
4. **Generate Summary**: Once recording stops, the Hybrid Summarizer automatically generates a summary and outline.
5. **Export**: Use the PDF icon in the Session screen to export and share your notes.

---

## 🖼️ Screenshots

| Home Screen | Recording UI | Session Review |
|:---:|:---:|:---:|
| ![Home](docs/images/home.png) | ![Recording](docs/images/recording.png) | ![Session](docs/images/session.png) |

---

## 🌐 API Endpoints (Optional Server Mode)

If using the optional `ApiService` backend, the following endpoints are utilized:

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/sessions/create` | Initializes a new recording session |
| `POST` | `/sessions/:id/chunk` | Uploads a 30s audio chunk |
| `POST` | `/sessions/:id/stop` | Finalizes the session and triggers processing |
| `GET` | `/sessions/:id` | Retrieves the session transcript |
| `GET` | `/sessions/:id/summary` | Retrieves the AI-generated summary |
| `GET` | `/sessions/:id/status` | Checks processing status |

---

## 🔑 Environment Variables

Required keys in `src/config/keys.ts`:

| Variable | Description | Source |
|---|---|---|
| `google` | Google Gemini API Key | [AI Studio](https://aistudio.google.com/) |
| `groq` | Groq Cloud API Key | [Groq Console](https://console.groq.com/) |
| `openrouter` | OpenRouter API Key | [OpenRouter](https://openrouter.ai/) |

---

## 🧠 AI Pipeline

The TranscriptAI pipeline is designed for high performance and privacy.

### Pipeline Workflow
- **Input**: High-fidelity audio captured at 16kHz mono, saved as 30-second WAV chunks.
- **Data Preprocessing**: Chunks are queued and processed serially to manage device RAM efficiently.
- **Transcription**: On-device inference using Whisper GGML (base.en).
- **Inference Workflow**:
  1. Transcription happens chunk-by-chunk in a background task.
  2. Upon completion, a summarization cascade triggers.
  3. Tries Cloud APIs (Gemini → Groq → OpenRouter).
  4. Falls back to Local LLM (Gemma) or TextRank if offline.
- **Output**: A structured markdown response containing a Summary, Participant list, Action Items, and a timestamped Topic Outline.
- **Limitations**: Whisper performance varies by device CPU; cloud summarization requires an internet connection.

### System Architecture
```mermaid
graph TD
  A[Microphone] --> B[AudioService]
  B --> C[30s WAV Chunks]
  C --> D[OfflineService]
  D --> E[Whisper Transcription]
  E --> F[Local Storage - Encrypted]
  F --> G[HybridSummarizer]
  G --> H{Network Available?}
  H -- Yes --> I[Gemini/Groq/OpenRouter]
  H -- No --> J[TextRank / Local LLM]
  I --> K[Final Summary & Outline]
  J --> K
  K --> L[UI / PDF Export]
```

---

## 🔮 Future Improvements

- [ ] **Speaker Diarization**: Identify different speakers in the transcript.
- [ ] **iOS Support**: Port native background audio and Whisper integration to iOS.
- [ ] **Multi-language Support**: Expand beyond English using multilingual Whisper models.
- [ ] **Secure Enclave**: Upgrade XOR encryption to use Android Keystore/iOS Keychain.

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:
1. Fork the Project.
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`).
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the Branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

---

## 📜 License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 👤 Author

**Rajesh S**
- GitHub: [@rajkrish63](https://github.com/rajkrish63)
- LinkedIn: [Rajesh S](https://www.linkedin.com/in/rajesh-s-337414256)

---
<div align="center">
© 2026 Transcriber Teams — Built for privacy.
</div>
