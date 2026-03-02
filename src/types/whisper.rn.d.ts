declare module 'whisper.rn' {
    export interface TranscribeOptions {
        language?: string;
        maxThreads?: number;
        beamSize?: number;
        bestOf?: number;
        [key: string]: any;
    }

    export interface TranscribeResult {
        result: string;
        isAborted?: boolean;
        segments?: Array<{ text: string; t0: number; t1: number }>;
    }

    export interface WhisperContext {
        id: number;
        transcribe(
            filePathOrBase64: string | number,
            options?: TranscribeOptions,
        ): { stop: () => Promise<void>; promise: Promise<TranscribeResult> };
        release(): Promise<void>;
    }

    export interface ContextOptions {
        filePath: string | number;
        isBundleAsset?: boolean;
        useGpu?: boolean;
        useFlashAttn?: boolean;
        useCoreMLIos?: boolean;
    }

    export function initWhisper(options: ContextOptions): Promise<WhisperContext>;
    export function releaseAllWhisper(): Promise<void>;
}
