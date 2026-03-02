import { DeviceEventEmitter } from 'react-native';

export type RecordingState =
    | 'IDLE'
    | 'RECORDING'
    | 'UPLOADING'
    | 'PROCESSING'
    | 'READY'
    | 'ERROR'
    | 'STOPPED';

export interface SessionSnapshot {
    session_id: string | null;
    state: RecordingState;
    elapsed_time_sec: number;
    progress_pct: number | null;
    stage: string | null;
    message: string;
    start_time: number | null;
    audio_duration_captured: number;
    last_checkpoint_time: number | null;
}

const DEFAULT_SNAPSHOT: SessionSnapshot = {
    session_id: null,
    state: 'IDLE',
    elapsed_time_sec: 0,
    progress_pct: null,
    stage: null,
    message: '',
    start_time: null,
    audio_duration_captured: 0,
    last_checkpoint_time: null,
};

// Lightweight custom emitter (no Node.js 'events' module needed)
type Listener = (snap: SessionSnapshot) => void;

class SessionStateService {
    private static instance: SessionStateService;
    private snap: SessionSnapshot = { ...DEFAULT_SNAPSHOT };
    private listeners: Set<Listener> = new Set();

    public static getInstance() {
        if (!SessionStateService.instance) {
            SessionStateService.instance = new SessionStateService();
        }
        return SessionStateService.instance;
    }

    // ─── Subscription API ─────────────────────────────────────────────────────

    public on(event: 'change', listener: Listener) {
        this.listeners.add(listener);
        return this;
    }

    public off(event: 'change', listener: Listener) {
        this.listeners.delete(listener);
        return this;
    }

    // ─── Public API ───────────────────────────────────────────────────────────

    public startSession(sessionId: string) {
        this.snap = {
            ...DEFAULT_SNAPSHOT,
            session_id: sessionId,
            state: 'RECORDING',
            start_time: Date.now(),
            last_checkpoint_time: Date.now(),
            message: 'Recording in progress…',
        };
        this._emit();
    }

    public setState(state: RecordingState, stage: string | null = null, message?: string) {
        this.snap = {
            ...this.snap,
            state,
            stage: stage ?? null,
            message: message ?? this._defaultMessage(state, stage),
            last_checkpoint_time: Date.now(),
        };
        this._emit();
    }

    public setProgress(pct: number) {
        this.snap = { ...this.snap, progress_pct: Math.round(pct) };
        this._emit();
    }

    public setStage(stage: string) {
        this.snap = { ...this.snap, stage, message: `${stage}…` };
        this._emit();
    }

    /** Update elapsed time only — never changes state or stops the timer. */
    public updateElapsed(sec: number) {
        this.snap = { ...this.snap, elapsed_time_sec: sec };
        this._emit();
    }

    public setError(reason: string) {
        this.snap = {
            ...this.snap,
            state: 'ERROR',
            stage: null,
            message: reason,
            last_checkpoint_time: Date.now(),
        };
        this._emit();
    }

    public stopSession() {
        this.snap = {
            ...this.snap,
            state: 'STOPPED',
            stage: null,
            audio_duration_captured: this.snap.elapsed_time_sec,
            last_checkpoint_time: Date.now(),
            message: 'Recording stopped.',
        };
        this._emit();
    }

    public resetSession() {
        this.snap = { ...DEFAULT_SNAPSHOT };
        this._emit();
    }

    public getSnapshot(): SessionSnapshot {
        return { ...this.snap };
    }

    public isRecording(): boolean {
        return this.snap.state === 'RECORDING';
    }

    // ─── Internal ─────────────────────────────────────────────────────────────

    private _emit() {
        const s = this.getSnapshot();
        this.listeners.forEach(fn => fn(s));
        DeviceEventEmitter.emit('SESSION_STATE_CHANGE', s);
    }

    private _defaultMessage(state: RecordingState, stage: string | null): string {
        switch (state) {
            case 'RECORDING': return 'Recording in progress…';
            case 'UPLOADING': return 'Uploading audio…';
            case 'PROCESSING': return stage ? `${stage}…` : 'Processing…';
            case 'READY': return 'Session ready!';
            case 'ERROR': return 'An error occurred.';
            case 'STOPPED': return 'Recording stopped.';
            default: return '';
        }
    }
}

export default SessionStateService.getInstance();
