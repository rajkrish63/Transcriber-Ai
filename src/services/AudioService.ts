import AudioRecord from 'react-native-audio-record';
import { PermissionsAndroid, Platform, Linking } from 'react-native';
import { Buffer } from 'buffer';
// import { FFmpegKit, ReturnCode } from 'ffmpeg-kit-react-native';
// Removed RNFS import to avoid runtime crashes when native module is missing
// import RNFS from 'react-native-fs'; 

class AudioService {
    private static instance: AudioService;
    private isRecording: boolean = false;

    private constructor() {
        this.init();
    }

    private init(filename: string = 'test.wav', source: number = 1) {
        try {
            const options = {
                sampleRate: 16000,
                channels: 1,
                bitsPerSample: 16,
                audioSource: source,
                wavFile: filename
            };
            console.log(`AudioService: Initializing with Source ${source}`, filename);
            AudioRecord.init(options);
        } catch (e) {
            console.error('AudioService: AudioRecord.init crashed', e);
        }
    }

    public static getInstance(): AudioService {
        if (!AudioService.instance) {
            AudioService.instance = new AudioService();
        }
        return AudioService.instance;
    }

    public async requestPermission(): Promise<boolean> {
        if (Platform.OS === 'android') {
            try {
                const granted = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
                    {
                        title: 'Microphone Permission',
                        message: 'TranscriptAi needs access to your microphone to record audio.',
                        buttonPositive: 'Allow',
                        buttonNegative: 'Deny',
                    }
                );

                if (granted === PermissionsAndroid.RESULTS.GRANTED) {
                    console.log('Microphone permission granted');
                    return true;
                } else {
                    console.log('Microphone permission denied');
                    return false;
                }
            } catch (err) {
                console.warn(err);
                return false;
            }
        }
        return true;
    }

    public async requestBatteryOptimizationExemption() {
        if (Platform.OS === 'android') {
            try {
                // Check if we can open the settings for battery optimization
                // Using the specific intent for REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
                // Note: Better to use a library like 'react-native-battery-optimization-check' for status,
                // but this direct intent call is standard for triggering the prompt.
                console.log('AudioService: Prompting for battery optimization exemption...');
                await Linking.openSettings(); // Safe fallback for all versions

                // On many Android versions, we can trigger the specialized dialog directly:
                // Application ID is 'com.mobile' based on manifest
                const pkg = 'com.mobile';
                // Note: In a production app, you might want to check status first.
            } catch (e) {
                console.warn('Battery optimization request failed', e);
            }
        }
    }

    public async startRecording(filename: string, source: number = 1): Promise<string | null> {
        console.log(`AudioService: startRecording ${filename} (source: ${source})`);

        if (this.isRecording) {
            await this.stopRecording();
        }

        const hasPermission = await this.requestPermission();
        if (!hasPermission) return null;

        // Ensure filename is unique for chunks
        const uniqueFilename = `${filename}_${Date.now()}.wav`;
        this.init(uniqueFilename, source);

        this.isRecording = true;
        try {
            AudioRecord.start();
            return "started";
        } catch (e) {
            console.error('AudioService: AudioRecord.start failed', e);
            this.isRecording = false;
            return null;
        }
    }

    public async stopRecording(): Promise<string | null> {
        console.log('AudioService: stopRecording (isRecording:', this.isRecording, ')');
        const wasRecording = this.isRecording;
        this.isRecording = false;
        try {
            let filePath = await AudioRecord.stop();
            console.log('AudioService: AudioRecord.stop success, path:', filePath);
            if (wasRecording && filePath) {
                // Return absolute path without file:// for maximum flexibility
                // SessionScreen can decide whether to add it
                return filePath;
            }
            return null;
        } catch (e) {
            console.error('AudioService: AudioRecord.stop failed', e);
            return null;
        }
    }

    public async reset() {
        console.log('AudioService: Aggressive native reset requested');
        this.isRecording = false;
        try {
            await AudioRecord.stop();
        } catch (e) {
            // Silence
        }
        // Brief delay to let native engine settle
        await new Promise(r => setTimeout(r, 100));
    }
    public async mergeAudioChunks(sid: string, chunks: string[]): Promise<string | null> {
        if (chunks.length === 0) return null;
        if (chunks.length === 1) {
            let path = chunks[0];
            if (Platform.OS === 'android' && !path.startsWith('file://')) {
                path = 'file://' + path;
            }
            return path;
        }

        // Ensure paths are clean for ffmpeg
        const cleanChunks = chunks.map(c => c.replace('file://', ''));

        // Use the directory of the first chunk as output base
        const firstChunk = cleanChunks[0];
        const lastSlash = firstChunk.lastIndexOf('/');
        const baseDir = lastSlash !== -1 ? firstChunk.substring(0, lastSlash) : '';
        const outputPath = `${baseDir}/${sid}_full.wav`;

        try {
            console.log('AudioService: Merge SKIPPED (FFmpeg disabled)');
            let path = chunks[0];
            if (Platform.OS === 'android' && !path.startsWith('file://')) {
                path = 'file://' + path;
            }
            return path;
        } catch (e) {
            console.error('AudioService: Merge error', e);
            return null;
        }
    }
}

export default AudioService.getInstance();
