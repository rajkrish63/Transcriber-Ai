import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';

export interface Session {
    id: string;
    date: number;
    status: 'recording' | 'processing' | 'done';
    chunks: number; // Total chunks recorded
    processedChunks?: number; // Chunks transcribed
    preview?: string;
    transcript?: string;
    summary?: string;
    outline?: string;
    duration?: number; // in seconds
    audioPath?: string;
    isEncrypted?: boolean; // Track if this specific session is encrypted
}

class StorageService {
    private static instance: StorageService;
    private STORAGE_KEY = '@sessions';
    private SETTINGS_KEY = '@settings';
    private ENCRYPTION_KEY = 'transcriber_secret_key'; // In a real app, this would be user-defined or stored in Keychain

    private constructor() { }

    public static getInstance(): StorageService {
        if (!StorageService.instance) {
            StorageService.instance = new StorageService();
        }
        return StorageService.instance;
    }

    public async saveSession(session: Session): Promise<void> {
        try {
            const settings = await this.getSettings();
            const sessions = await this.getSessionsRaw();

            const index = sessions.findIndex(s => s.id === session.id);
            let mergedSession: Session;

            if (index !== -1) {
                // If existing session is encrypted on disk, decrypt it first to merge safely
                let existing = sessions[index];
                if (existing.isEncrypted) {
                    try {
                        existing = {
                            ...existing,
                            transcript: existing.transcript ? this.decrypt(existing.transcript) : existing.transcript,
                            summary: existing.summary ? this.decrypt(existing.summary) : existing.summary,
                            outline: existing.outline ? this.decrypt(existing.outline) : existing.outline,
                            isEncrypted: false
                        };
                    } catch (e) {
                        console.warn('saveSession: Could not decrypt existing for merge, proceeding with update only');
                    }
                }
                mergedSession = { ...existing, ...session };
            } else {
                mergedSession = { ...session };
            }

            // Now mergedSession is plaintext. Encrypt it if settings require.
            if (settings.isEncrypted) {
                if (mergedSession.transcript) mergedSession.transcript = this.encrypt(mergedSession.transcript);
                if (mergedSession.summary) mergedSession.summary = this.encrypt(mergedSession.summary);
                if (mergedSession.outline) mergedSession.outline = this.encrypt(mergedSession.outline);
                mergedSession.isEncrypted = true;
            } else {
                mergedSession.isEncrypted = false;
            }

            if (index !== -1) {
                sessions[index] = mergedSession;
            } else {
                sessions.unshift(mergedSession);
            }

            await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(sessions));
        } catch (e) {
            console.error('Failed to save session', e);
        }
    }

    private async getSessionsRaw(): Promise<Session[]> {
        const json = await AsyncStorage.getItem(this.STORAGE_KEY);
        return json != null ? JSON.parse(json) : [];
    }

    public async getSessions(): Promise<Session[]> {
        try {
            const json = await AsyncStorage.getItem(this.STORAGE_KEY);
            let sessions: Session[] = json != null ? JSON.parse(json) : [];

            // Return plaintext sessions to the application
            return sessions.map(s => {
                if (s.isEncrypted) {
                    try {
                        return {
                            ...s,
                            transcript: s.transcript ? this.decrypt(s.transcript) : s.transcript,
                            summary: s.summary ? this.decrypt(s.summary) : s.summary,
                            outline: s.outline ? this.decrypt(s.outline) : s.outline,
                            isEncrypted: false // marked as plaintext for internal use
                        };
                    } catch (err) {
                        console.error('Failed to decrypt session', s.id);
                        return s;
                    }
                }
                return s;
            });
        } catch (e) {
            console.error('Failed to load sessions', e);
            return [];
        }
    }

    public async getSession(id: string): Promise<Session | undefined> {
        try {
            const sessions = await this.getSessions();
            return sessions.find(s => s.id === id);
        } catch (e) {
            console.error('Failed to get session', e);
            return undefined;
        }
    }

    public async deleteSession(id: string): Promise<void> {
        try {
            const sessions = await this.getSessions();
            const filtered = sessions.filter(s => s.id !== id);
            await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
        } catch (e) {
            console.error('Failed to delete session', e);
        }
    }

    public async clearAll(): Promise<void> {
        await AsyncStorage.removeItem(this.STORAGE_KEY);
    }

    public async fileExists(path: string): Promise<boolean> {
        try {
            return await RNFS.exists(path);
        } catch (e) {
            return false;
        }
    }

    public async getSettings(): Promise<{
        isOffline: boolean;
        isEncrypted: boolean;
        modelPath: string;
        whisperModelPath: string;
        preferredAudioSource?: number;
        theme?: 'light' | 'dark'
    }> {
        try {
            const json = await AsyncStorage.getItem(this.SETTINGS_KEY);
            return json != null ? JSON.parse(json) : {
                isOffline: true,
                isEncrypted: false,
                modelPath: '',
                whisperModelPath: '',
                preferredAudioSource: 1,
                theme: 'light'
            };
        } catch (e) {
            return {
                isOffline: true,
                isEncrypted: false,
                modelPath: '',
                whisperModelPath: '',
                preferredAudioSource: 1,
                theme: 'light'
            };
        }
    }

    public async saveSettings(settings: {
        isOffline: boolean;
        isEncrypted: boolean;
        modelPath: string;
        whisperModelPath: string;
        preferredAudioSource?: number;
        theme?: 'light' | 'dark'
    }): Promise<void> {
        try {
            await AsyncStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {
            console.error('Failed to save settings', e);
        }
    }

    // --- LIGHTWEIGHT ENCRYPTION (XOR-Cipher) ---
    // Note: For production, use react-native-encrypted-storage or similar native security
    private encrypt(text: string): string {
        try {
            let result = "";
            for (let i = 0; i < text.length; i++) {
                result += String.fromCharCode(text.charCodeAt(i) ^ this.ENCRYPTION_KEY.charCodeAt(i % this.ENCRYPTION_KEY.length));
            }
            // Use 4-byte padding for all UTF-16 character codes (SAFE for Unicode)
            return result.split('').map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
        } catch (e) {
            return text;
        }
    }

    private decrypt(hex: string): string {
        try {
            let text = "";
            for (let i = 0; i < hex.length; i += 4) {
                text += String.fromCharCode(parseInt(hex.substr(i, 4), 16));
            }
            let result = "";
            for (let i = 0; i < text.length; i++) {
                result += String.fromCharCode(text.charCodeAt(i) ^ this.ENCRYPTION_KEY.charCodeAt(i % this.ENCRYPTION_KEY.length));
            }
            return result;
        } catch (e) {
            return hex; // Fallback to raw if decryption fails
        }
    }
}

export default StorageService.getInstance();
