import StorageService from './StorageService';
import { initWhisper } from 'whisper.rn';
import HybridSummarizer from '../summarizer/HybridSummarizer';
import SessionStateService from './SessionStateService';

const formatMMSS = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
};

class OfflineService {
    private static instance: OfflineService;
    private isSummarizing: Set<string> = new Set();
    private whisperContext: any = null;
    private aiTaskPromise: Promise<void> = Promise.resolve();

    public static getInstance() {
        if (!OfflineService.instance) {
            OfflineService.instance = new OfflineService();
        }
        return OfflineService.instance;
    }

    private async getWhisper(modelPath: string) {
        if (this.whisperContext) return this.whisperContext;
        try {
            console.log('OfflineService: Initializing Whisper context...');
            this.whisperContext = await initWhisper({ filePath: modelPath });
            return this.whisperContext;
        } catch (err) {
            console.error('OfflineService: Whisper init failed', err);
            return null;
        }
    }

    /**
     * Releases the Whisper native context to free RAM.
     */
    private async releaseWhisper() {
        if (this.whisperContext) {
            try {
                await this.whisperContext.release();
                console.log('OfflineService: Whisper native context released.');
            } catch (e) {
                console.warn('OfflineService: Whisper release error (non-fatal):', e);
            }
            this.whisperContext = null;
        }
    }

    /**
     * Handles transcription for a single audio chunk (Serialized in Unified Queue)
     */
    public async processChunk(sessionId: string, filePath: string, isFinal: boolean = false) {
        console.log(`OfflineService: Queueing AI task for ${sessionId} (final: ${isFinal})`);

        // Add to the unified serial execution chain
        this.aiTaskPromise = this.aiTaskPromise.then(async () => {
            try {
                // Only show PROCESSING state for final chunk — intermediate chunks
                // transcribe silently so the recording UI/notification stays intact.
                if (isFinal) {
                    SessionStateService.setState('PROCESSING', 'Transcribing…');
                }
                console.log(`OfflineService: [Queue] Starting transcription task for ${sessionId} (final: ${isFinal})...`);
                await this.processChunkInternal(sessionId, filePath, isFinal);

                if (isFinal) {
                    const session = await StorageService.getSession(sessionId);
                    const processed = session?.processedChunks || 0;
                    const total = session?.chunks || 0;

                    console.log(`OfflineService: [Queue] Final chunk transcribed. State: ${processed}/${total}`);

                    if (processed >= total) {
                        console.log('OfflineService: [Queue] All chunks processed. Starting summary...');
                        await this.triggerSummary(sessionId);
                    } else {
                        console.warn(`OfflineService: [Queue] Final chunk done but only ${processed}/${total} processed. Waiting...`);
                    }
                }
            } catch (err) {
                console.error('OfflineService: [Queue] AI task failed', err);
            }
        });

        return this.aiTaskPromise;
    }

    private async processChunkInternal(sessionId: string, filePath: string, isFinal: boolean = false) {
        console.log(`OfflineService: Processing chunk for ${sessionId} (final: ${isFinal})`);
        const settings = await StorageService.getSettings();

        if (!settings.whisperModelPath) {
            console.error('OfflineService: No Whisper model path configured');
            return;
        }

        try {
            const context = await this.getWhisper(settings.whisperModelPath);
            if (context) {
                console.log('OfflineService: Starting Whisper for', filePath);

                let result = '';
                try {
                    const { promise } = context.transcribe(filePath, {
                        maxThreads: 4,
                        language: 'en',
                        beamSize: 5, // Increased for better accuracy
                        bestOf: 5,   // Increased for better accuracy
                    });
                    const transcriptionResult = await promise;
                    result = transcriptionResult.result;
                } catch (transcribeErr) {
                    console.error('OfflineService: Native transcription crash avoided:', transcribeErr);
                }

                const session = await StorageService.getSession(sessionId);

                if (session) {
                    const newProcessed = (session.processedChunks || 0) + 1;
                    let nextTranscript = session.transcript || '';

                    // Hallucination filter: Ignore common garbage output from silence
                    const hallucinations = [
                        '[BLANK_AUDIO]', '[MUSIC PLAYING]', '[SOUND]',
                        '(wind howling)', 'Thank you.', 'Thanks for watching.',
                        'Subtitle by', 'www.', 'Subscribe'
                    ];

                    const isHallucination = !result || result.trim().length < 2 || hallucinations.some(h => result.includes(h));

                    if (!isHallucination) {
                        // Correct sync: Each chunk is now 30 seconds
                        const timestamp = `[${formatMMSS((newProcessed - 1) * 30)}]`;
                        nextTranscript = (nextTranscript ? nextTranscript + '\n' : '') + `${timestamp} ` + result.trim();

                        await StorageService.saveSession({
                            ...session,
                            // Never overwrite a non-zero duration with 0 (race with performStop)
                            duration: session.duration || (newProcessed * 30),
                            transcript: nextTranscript,
                            processedChunks: newProcessed,
                        });
                    } else {
                        // Still increment processed count so summary triggers eventually
                        await StorageService.saveSession({
                            ...session,
                            duration: session.duration || (newProcessed * 30),
                            processedChunks: newProcessed,
                        });
                    }

                    console.log(`OfflineService: Chunk ${newProcessed} done. Hallucinated: ${isHallucination}`);
                }
            }
        } catch (err) {
            console.error('OfflineService: Transcription failed', err);
        } finally {
            // Aggressive RAM management: Release model after every chunk to stay <300MB
            await this.releaseWhisper();
        }
    }

    /**
     * Triggers AI summarization using HybridSummarizer (Google → Groq → OpenRouter → Local)
     */
    public async triggerSummary(sessionId: string) {
        if (this.isSummarizing.has(sessionId)) return;

        const session = await StorageService.getSession(sessionId);
        if (!session || !session.transcript || session.summary) return;

        console.log('OfflineService: Triggering hybrid summary for', sessionId);
        this.isSummarizing.add(sessionId);
        SessionStateService.setState('PROCESSING', 'Summarizing…');

        try {
            // Release Whisper RAM before running the cloud/local summarizer
            await this.releaseWhisper();

            const { summary, outline, source } = await HybridSummarizer.summarize(session.transcript);

            console.log(`OfflineService: Summary & Outline complete via [${source}] for`, sessionId);

            if (summary || outline) {
                await StorageService.saveSession({
                    ...session,
                    summary: summary || session.summary,
                    outline: outline || session.outline,
                    status: 'done',
                    preview: (summary || outline || '').substring(0, 70) + '...',
                });
            } else {
                // Both came back empty — still mark done
                await StorageService.saveSession({
                    ...session,
                    status: 'done',
                    preview: session.transcript.substring(0, 70) + '...',
                });
            }
            SessionStateService.setState('READY', null, 'Session ready!');
        } catch (err) {
            console.error('OfflineService: Summary failed', err);
            SessionStateService.setError('Summarization failed. Tap to retry.');
            // Mark done even on error so session doesn't stay stuck in 'processing'
            const sessNow = await StorageService.getSession(sessionId);
            if (sessNow && sessNow.status === 'processing') {
                await StorageService.saveSession({
                    ...sessNow,
                    status: 'done',
                    preview: sessNow.transcript?.substring(0, 70) + '...' || 'Transcription complete',
                });
            }
        } finally {
            this.isSummarizing.delete(sessionId);
        }
    }

    /**
     * Scans ALL sessions and resumes any that are stuck in 'processing':
     *  - Has a transcript but no summary → re-runs triggerSummary (cloud/local)
     *  - Has no transcript at all (audio lost) → marks done so it stops spinning
     * Returns the number of sessions that were acted on.
     */
    public async resumeAllPending(): Promise<number> {
        const sessions = await StorageService.getSessions();
        const pending = sessions.filter(s => s.transcript && !s.summary);

        console.log(`OfflineService: Found ${pending.length} pending session(s) to resume.`);

        let count = 0;
        for (const session of pending) {
            if (session.transcript && !session.summary) {
                // Transcript exists but no summary — re-trigger summary
                console.log(`OfflineService: Resuming summary for ${session.id}`);
                // Queue in the serial chain
                this.aiTaskPromise = this.aiTaskPromise.then(() => this.triggerSummary(session.id));
                count++;
            } else if (!session.transcript) {
                // No transcript at all (audio files gone) — mark done to unblock UI
                console.log(`OfflineService: Marking abandoned session ${session.id} as done.`);
                await StorageService.saveSession({
                    ...session,
                    status: 'done',
                    preview: 'No audio captured',
                });
                count++;
            }
        }

        return count;
    }
}

export default OfflineService.getInstance();
