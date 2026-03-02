import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Switch, Alert, Platform, ActivityIndicator } from 'react-native';
import ApiService from '../services/ApiService';
import StorageService from '../services/StorageService';
import DocumentPicker from 'react-native-document-picker';
import RNFS from 'react-native-fs';
import { version as appVersion } from '../../package.json';

import { useAppTheme } from '../context/ThemeContext';
import { normalize } from '../utils/typography';
import { CustomAlert } from '../components/MeetMindComponents';

const SettingsScreen = ({ navigation }: any) => {
    const { colors, theme, toggleTheme } = useAppTheme();
    const [ip, setIp] = useState(ApiService.getBaseUrl().replace('http://', ''));
    const [isOffline, setIsOffline] = useState(false);
    const [isEncrypted, setIsEncrypted] = useState(false);
    const [whisperModelPath, setWhisperModelPath] = useState('');
    const [summaryModelPath, setSummaryModelPath] = useState('');
    const [isDownloadingWhisper, setIsDownloadingWhisper] = useState(false);
    const [isDownloadingSummary, setIsDownloadingSummary] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState(0);
    const [isInitializing, setIsInitializing] = useState(false);

    // Custom Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertConfig, setAlertConfig] = useState<any>({ title: '', message: '', actions: [] });

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        const settings = await StorageService.getSettings();
        setIsOffline(settings.isOffline);
        setIsEncrypted(settings.isEncrypted || false);
        setWhisperModelPath(settings.whisperModelPath || '');
        setSummaryModelPath(settings.modelPath || '');
    };

    const pickFile = async (type: 'summary' | 'whisper') => {
        try {
            const res = await DocumentPicker.pickSingle({
                type: [DocumentPicker.types.allFiles],
                copyTo: 'cachesDirectory'
            });
            if (res.fileCopyUri) {
                // Decode URI and remove 'file://' prefix for native compatibility
                let path = decodeURIComponent(res.fileCopyUri);
                path = path.replace('file://', '');

                if (type === 'whisper') setWhisperModelPath(path);
                else setSummaryModelPath(path);
            }
        } catch (err) {
            if (!DocumentPicker.isCancel(err)) {
                console.error('Picker error:', err);
            }
        }
    };

    const downloadModel = async (type: 'whisper' | 'summary') => {
        const WHISPER_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin';
        const SUMMARY_ID = '1CIWtimFG3VvuqW29RNDNmgVKgA3wEZcK';

        let downloadUrl = '';
        let filename = '';

        if (type === 'whisper') {
            downloadUrl = WHISPER_URL;
            filename = 'ggml-base.en.bin';
        } else {
            downloadUrl = `https://drive.google.com/uc?export=download&id=${SUMMARY_ID}`;
            filename = 'gemma-1.1-2b-it-gpu-int4.bin';
        }

        const destPath = `${RNFS.DocumentDirectoryPath}/${filename}`;

        try {
            if (type === 'whisper') setIsDownloadingWhisper(true);
            else setIsDownloadingSummary(true);
            setDownloadProgress(0);

            const download = RNFS.downloadFile({
                fromUrl: downloadUrl,
                toFile: destPath,
                progress: (res: any) => {
                    const pct = res.contentLength > 0 ? res.bytesWritten / res.contentLength : 0;
                    setDownloadProgress(Math.round(pct * 100));
                },
                progressDivider: 5,
            });

            const result = await download.promise;

            if (result.statusCode === 200) {
                if (type === 'whisper') setWhisperModelPath(destPath);
                else setSummaryModelPath(destPath);
                setAlertConfig({
                    title: 'Success',
                    message: `${type === 'whisper' ? 'Whisper' : 'Summary'} model downloaded!`,
                    actions: [{ text: 'OK' }]
                });
                setAlertVisible(true);
            } else {
                setAlertConfig({
                    title: 'Error',
                    message: `Download failed (status ${result.statusCode})`,
                    actions: [{ text: 'OK' }]
                });
                setAlertVisible(true);
            }
        } catch (err) {
            console.error('Download error:', err);
            setAlertConfig({
                title: 'Download Failed',
                message: String(err),
                actions: [{ text: 'OK' }]
            });
            setAlertVisible(true);
        } finally {
            if (type === 'whisper') setIsDownloadingWhisper(false);
            else setIsDownloadingSummary(false);
        }
    };

    const saveSettings = async () => {
        ApiService.setBaseUrl(`http://${ip}`);
        await StorageService.saveSettings({
            isOffline,
            isEncrypted,
            modelPath: summaryModelPath,
            whisperModelPath,
            theme
        });
        navigation.goBack();
    };

    const SettingRow = ({ label, value, desc, isInput = false, children }: any) => (
        <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
                {desc && <Text style={[styles.desc, { color: colors.muted }]}>{desc}</Text>}
                {isInput && (
                    <TextInput
                        style={[styles.input, { backgroundColor: colors.surface2, borderColor: colors.border, color: colors.text }]}
                        value={value}
                        onChangeText={(text: string) => {
                            if (label === 'Server IP Address') setIp(text);
                            else if (label === 'Whisper Model Path') setWhisperModelPath(text);
                        }}
                        placeholder={
                            label === 'Server IP Address' ? "192.168.1.X:5000" :
                                label === 'Summary Model Path' ? "/storage/emulated/0/Download/model.task" :
                                    "/storage/emulated/0/Download/ggml-base.bin"
                        }
                        placeholderTextColor={colors.muted}
                    />
                )}
            </View>
            {!isInput && !children && <Text style={[styles.value, { color: colors.accent }]}>{value}</Text>}
            {children}
        </View>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.bg }]}>
            {/* Top Bar */}
            <View style={[styles.topBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface2, borderColor: colors.border }]} onPress={() => navigation.goBack()}>
                    <Text style={[styles.backText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>App <Text style={{ color: colors.accent }}>Settings</Text></Text>
                <View style={{ width: 32 }} />
            </View>

            <ScrollView style={styles.body}>
                <View style={styles.group}>
                    <Text style={[styles.groupLabel, { color: colors.muted }]}>🎨 APPEARANCE</Text>
                    <SettingRow label="Dark Mode" desc="Enable dark theme for the interface">
                        <Switch
                            value={theme === 'dark'}
                            onValueChange={toggleTheme}
                            trackColor={{ false: colors.surface2, true: colors.accent }}
                            thumbColor={theme === 'dark' ? (Platform.OS === 'ios' ? '#fff' : colors.white) : colors.muted}
                        />
                    </SettingRow>
                </View>

                <View style={styles.group}>
                    <Text style={[styles.groupLabel, { color: colors.muted }]}>🛡️ PRIVACY & DISCLOSURE</Text>
                    <SettingRow label="Session Encryption" desc="Encrypt sensitive transcripts in local storage">
                        <Switch
                            value={isEncrypted}
                            onValueChange={setIsEncrypted}
                            trackColor={{ false: colors.surface2, true: colors.accent }}
                            thumbColor={isEncrypted ? (Platform.OS === 'ios' ? '#fff' : colors.white) : colors.muted}
                        />
                    </SettingRow>
                </View>

                <View style={styles.group}>
                    <Text style={[styles.groupLabel, { color: colors.muted }]}>🤖 ON-DEVICE AI (OFFLINE ENGINE)</Text>
                    <View style={{ marginTop: 10 }}>
                        <View style={[styles.modelBox, { backgroundColor: colors.surface, borderColor: colors.border, marginBottom: 12 }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.label, { color: colors.text }]}>Summary Model (LLM/Gemma)</Text>
                                <Text style={[styles.pathText, { color: colors.muted }]} numberOfLines={1} ellipsizeMode="middle">
                                    {summaryModelPath || 'No model imported'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.importBtn, { backgroundColor: isDownloadingSummary ? colors.primaryLight : colors.surface2, borderColor: colors.accent }]}
                                onPress={() => downloadModel('summary')}
                                disabled={isDownloadingSummary}
                            >
                                {isDownloadingSummary ? (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <ActivityIndicator size="small" color={colors.accent} />
                                        <Text style={[styles.importBtnText, { color: colors.accent }]}>{downloadProgress}%</Text>
                                    </View>
                                ) : (
                                    <Text style={[styles.importBtnText, { color: colors.accent }]}>{summaryModelPath ? 'Re-Download' : 'Download'}</Text>
                                )}
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.modelBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.label, { color: colors.text }]}>Whisper Model (Transcription)</Text>
                                <Text style={[styles.pathText, { color: colors.muted }]} numberOfLines={1} ellipsizeMode="middle">
                                    {whisperModelPath || 'No model imported'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.importBtn, { backgroundColor: isDownloadingWhisper ? colors.primaryLight : colors.surface2, borderColor: colors.accent }]}
                                onPress={() => downloadModel('whisper')}
                                disabled={isDownloadingWhisper}
                            >
                                {isDownloadingWhisper ? (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <ActivityIndicator size="small" color={colors.accent} />
                                        <Text style={[styles.importBtnText, { color: colors.accent }]}>{downloadProgress}%</Text>
                                    </View>
                                ) : (
                                    <Text style={[styles.importBtnText, { color: colors.accent }]}>{whisperModelPath ? 'Re-Download' : 'Download'}</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: colors.accent, shadowColor: colors.accent }, isInitializing && { opacity: 0.7 }]}
                    onPress={saveSettings}
                    disabled={isInitializing}
                >
                    <Text style={[styles.saveBtnText, { color: '#FFF' }]}>
                        {isInitializing ? 'INITIALIZING AI...' : 'Save Changes'}
                    </Text>
                </TouchableOpacity>

                <View style={[styles.group, { marginTop: 30, alignItems: 'center' }]}>
                    <Text style={[styles.versionText, { color: colors.muted }]}>Transcriber AI v{appVersion}</Text>
                    <Text style={[styles.copyrightText, { color: colors.muted }]}>© 2026 Transcriber Teams</Text>
                </View>
            </ScrollView>

            <CustomAlert
                visible={alertVisible}
                title={alertConfig.title}
                message={alertConfig.message}
                actions={alertConfig.actions}
                onClose={() => setAlertVisible(false)}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 32, height: 32, borderRadius: 12,
        borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    },
    backText: { fontSize: normalize(18) },
    headerTitle: { fontSize: normalize(16), fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 },
    body: { flex: 1, padding: 20 },
    group: { marginBottom: 20 },
    groupLabel: { fontSize: normalize(10), letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8, paddingLeft: 4 },
    disclosureBox: {
        padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 15, borderStyle: 'dashed'
    },
    disclosureTitle: { fontSize: normalize(13), fontWeight: '700', marginBottom: 6 },
    disclosureText: { fontSize: normalize(12), lineHeight: 18 },
    row: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 6,
    },
    label: { fontSize: normalize(14), fontWeight: '600' },
    desc: { fontSize: normalize(11), marginTop: 2 },
    value: { fontSize: normalize(12), fontFamily: 'monospace' },
    input: {
        borderRadius: 12, fontFamily: 'monospace', fontSize: normalize(13),
        padding: 10, marginTop: 6, width: '100%', borderWidth: 1,
    },
    saveBtn: {
        width: '100%', padding: 15, borderRadius: 16,
        alignItems: 'center', marginTop: 8, shadowOpacity: 0.3, shadowRadius: 10, elevation: 4,
    },
    saveBtnText: { fontSize: normalize(14), fontWeight: 'bold', letterSpacing: 0.5 },
    modelBox: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1,
    },
    pathText: { fontSize: normalize(11), marginTop: 4, fontFamily: 'monospace' },
    importBtn: {
        paddingHorizontal: 12, paddingVertical: 8,
        borderRadius: 8, borderWidth: 1,
    },
    importBtnText: { fontSize: normalize(11), fontWeight: 'bold', textTransform: 'uppercase' },
    versionText: { fontSize: normalize(12), fontWeight: '600', marginBottom: 4 },
    copyrightText: { fontSize: normalize(10) }
});

export default SettingsScreen;
