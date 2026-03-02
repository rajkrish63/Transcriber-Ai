/**
 * RecordingManager — Global singleton that owns ALL recording state.
 * Lives outside React, survives component unmounts and screen navigation.
 * RecordingScreen only calls start/stop on this service.
 */
import AudioService from './AudioService';
import StorageService from './StorageService';
import ApiService from './ApiService';
import OfflineService from './OfflineService';
import SessionStateService from './SessionStateService';
import { DeviceEventEmitter } from 'react-native';

const fmt = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
};

class RecordingManager {
    private static instance: RecordingManager;

    private _isRecording = false;
    private _isPaused = false;
    private _sessionId: string | null = null;
    private _chunks: string[] = [];
    private _startTime = 0;
    private _elapsedSec = 0;  // tracks elapsed independently
    private _pausedAtSec = 0; // elapsed when paused

    // Timers (service-level, not component-level)
    private _notifTimer: ReturnType<typeof setInterval> | null = null;
    private _chunkTimer: ReturnType<typeof setInterval> | null = null;

    public static getInstance() {
        if (!RecordingManager.instance) {
            RecordingManager.instance = new RecordingManager();
            RecordingManager.instance._setupNotifActions();
        }
        return RecordingManager.instance;
    }

    // ── Notification action handlers (persistent, never removed) ─────────────
    private _setupNotifActions() {
        DeviceEventEmitter.addListener('NOTIFICATION_STOP', () => {
            console.log('RecordingManager: NOTIFICATION_STOP received');
            this.stopRecording();
        });
        DeviceEventEmitter.addListener('NOTIFICATION_PAUSE', () => {
            console.log('RecordingManager: NOTIFICATION_PAUSE received');
            if (this._isPaused) {
                this.resumeRecording();
            } else {
                this.pauseRecording();
            }
        });
        DeviceEventEmitter.addListener('NOTIFICATION_RESUME', () => {
            console.log('RecordingManager: NOTIFICATION_RESUME received');
            this.resumeRecording();
        });
    }

    // ── Public API ────────────────────────────────────────────────────────────

    public get isRecording() { return this._isRecording; }
    public get isPaused() { return this._isPaused; }
    public get sessionId() { return this._sessionId; }
    public get chunks() { return [...this._chunks]; }
    public get startTime() { return this._startTime; }

    public async startRecording(sessionId: string): Promise<boolean> {
        if (this._isRecording) {
            console.warn('RecordingManager: Already recording, ignoring start');
            return true;
        }

        console.log('RecordingManager: Starting for session', sessionId);

        const started = await AudioService.startRecording(sessionId);
        if (!started) {
            console.error('RecordingManager: AudioService.startRecording failed');
            return false;
        }

        this._isRecording = true;
        this._sessionId = sessionId;
        this._chunks = [];
        this._startTime = Date.now();
        this._elapsedSec = 0;

        // Start global session state ticker
        SessionStateService.startSession(sessionId);

        // Notification + elapsed timer — computed from _startTime directly.
        // This is independent of SessionStateService state so it can never be
        // frozen by OfflineService changing state during background chunk processing.
        this._notifTimer = setInterval(() => {
            if (!this._isRecording || this._isPaused) return;
            this._elapsedSec = this._pausedAtSec + Math.round((Date.now() - this._startTime) / 1000);

            // Push elapsed to SessionStateService so the React banner stays in sync
            SessionStateService.updateElapsed(this._elapsedSec);

            // Update notification (inline require to avoid circular dep at module load)
            const { default: NotificationService } = require('./NotificationService');
            NotificationService.displayRecordingNotification(fmt(this._elapsedSec), false);
        }, 1000);

        // Chunk splitter — every 30 s
        this._chunkTimer = setInterval(() => this._handleChunk(), 30000);

        DeviceEventEmitter.emit('RECORDING_STARTED', { sessionId });
        return true;
    }

    public async stopRecording(): Promise<void> {
        if (!this._isRecording) return;
        console.log('RecordingManager: Stopping recording for session', this._sessionId);

        // If paused, capture _elapsedSec as final; if active compute from startTime + pausedAt
        if (!this._isPaused) {
            this._elapsedSec = this._pausedAtSec + Math.round((Date.now() - this._startTime) / 1000);
        }

        this._clearTimers();
        this._isRecording = false;
        this._isPaused = false;

        const finalDuration = Math.max(this._elapsedSec, this._chunks.length * 30);

        const filePath = await AudioService.stopRecording();

        // Stop foreground notification
        const { default: NotificationService } = require('./NotificationService');
        NotificationService.stopNotification();

        const sid = this._sessionId;
        if (!sid) return;

        SessionStateService.setState('UPLOADING', null, 'Uploading audio…');

        const allChunks = filePath ? [...this._chunks, filePath] : [...this._chunks];
        this._chunks = [];

        // Save duration immediately
        const sess = await StorageService.getSession(sid);
        if (sess) {
            await StorageService.saveSession({
                ...sess,
                chunks: allChunks.length,
                duration: finalDuration,
            });
        }

        SessionStateService.setState('PROCESSING', 'Transcribing…');

        const settings = await StorageService.getSettings();
        if (settings.isOffline && filePath) {
            OfflineService.processChunk(sid, filePath, true);
        } else if (!settings.isOffline && filePath) {
            await ApiService.uploadChunk(sid, filePath);
            await ApiService.stopSession(sid);
        }

        // Merge audio chunks
        const fullAudioPath = await AudioService.mergeAudioChunks(sid, allChunks);
        if (fullAudioPath) {
            const sessFinal = await StorageService.getSession(sid);
            if (sessFinal) {
                await StorageService.saveSession({ ...sessFinal, audioPath: fullAudioPath });
            }
        }

        this._sessionId = null;
        DeviceEventEmitter.emit('RECORDING_STOPPED', { sessionId: sid });
    }

    public async pauseRecording(): Promise<void> {
        if (!this._isRecording || this._isPaused) return;
        console.log('RecordingManager: Pausing recording for session', this._sessionId);

        // Save the current partial chunk
        const filePath = await AudioService.stopRecording();
        if (filePath) {
            this._chunks.push(filePath);
        }

        this._isPaused = true;
        // Freeze elapsed at current value
        this._pausedAtSec = this._elapsedSec;

        const { default: NotificationService } = require('./NotificationService');
        NotificationService.displayRecordingNotification(fmt(this._elapsedSec), true);

        SessionStateService.setState('RECORDING', null, 'Recording paused');
        DeviceEventEmitter.emit('RECORDING_PAUSED');
    }

    public async resumeRecording(): Promise<void> {
        if (!this._isRecording || !this._isPaused) return;
        const sid = this._sessionId;
        if (!sid) return;
        console.log('RecordingManager: Resuming recording for session', sid);

        const started = await AudioService.startRecording(sid);
        if (!started) {
            console.error('RecordingManager: Could not restart audio on resume');
            return;
        }

        this._isPaused = false;
        // Reset startTime so elapsed continues from _pausedAtSec
        this._startTime = Date.now();

        const { default: NotificationService } = require('./NotificationService');
        NotificationService.displayRecordingNotification(fmt(this._elapsedSec), false);

        SessionStateService.setState('RECORDING', null, 'Recording in progress…');
        DeviceEventEmitter.emit('RECORDING_RESUMED');
    }

    // ── Internal ─────────────────────────────────────────────────────────────

    private async _handleChunk() {
        const filePath = await AudioService.stopRecording();
        if (!filePath) return;

        this._chunks.push(filePath);
        const sid = this._sessionId;
        if (!sid) return;

        // Update chunk count in storage
        const sess = await StorageService.getSession(sid);
        if (sess) {
            await StorageService.saveSession({ ...sess, chunks: this._chunks.length });
        }

        const settings = await StorageService.getSettings();
        if (settings.isOffline) {
            OfflineService.processChunk(sid, filePath);
        } else {
            await ApiService.uploadChunk(sid, filePath);
        }

        // Restart audio for next chunk
        await AudioService.startRecording(sid);
    }

    private _clearTimers() {
        if (this._notifTimer) { clearInterval(this._notifTimer); this._notifTimer = null; }
        if (this._chunkTimer) { clearInterval(this._chunkTimer); this._chunkTimer = null; }
    }
}

export default RecordingManager.getInstance();
