import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    Animated, Easing, Platform, PermissionsAndroid,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import StorageService from '../services/StorageService';
import ApiService from '../services/ApiService';
import SessionStateService from '../services/SessionStateService';
import RecordingManager from '../services/RecordingManager';
import KeepAwake from 'react-native-keep-awake';
import { useAppTheme } from '../context/ThemeContext';
import { normalize } from '../utils/typography';
import { CustomAlert } from '../components/MeetMindComponents';
import { DeviceEventEmitter } from 'react-native';
import { useRecordingSession } from '../context/RecordingContext';

const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
};

const RecordingScreen = () => {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useAppTheme();
    const { session } = useRecordingSession();

    const isRecording = session.state === 'RECORDING';

    const [transcript, setTranscript] = useState('');
    const [displayedTranscript, setDisplayedTranscript] = useState('');

    const [alertVisible, setAlertVisible] = useState(false);
    const [alertConfig, setAlertConfig] = useState<any>({ title: '', message: '', actions: [] });

    const scrollRef = useRef<ScrollView>(null);
    const waveAnims = useRef([...Array(10)].map(() => new Animated.Value(20))).current;
    const waveInterval = useRef<ReturnType<typeof setInterval> | null>(null);
    const transPollInterval = useRef<ReturnType<typeof setInterval> | null>(null);

    // ── Waveform animation ────────────────────────────────────────────────
    useEffect(() => {
        if (isRecording) {
            waveInterval.current = setInterval(() => {
                waveAnims.forEach(anim => {
                    Animated.sequence([
                        Animated.timing(anim, { toValue: 20 + Math.random() * 55, duration: 150, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: false }),
                        Animated.timing(anim, { toValue: 20 + Math.random() * 20, duration: 150, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: false }),
                    ]).start();
                });
            }, 300);
        } else {
            if (waveInterval.current) clearInterval(waveInterval.current);
            waveAnims.forEach(a => a.setValue(20));
        }
        return () => { if (waveInterval.current) clearInterval(waveInterval.current); };
    }, [isRecording, waveAnims]);

    // ── Live transcript polling (UI only, survives independently) ─────────
    useEffect(() => {
        if (isRecording && session.session_id) {
            const sid = session.session_id;
            transPollInterval.current = setInterval(async () => {
                const settings = await StorageService.getSettings();
                if (!settings.isOffline) {
                    const t = await ApiService.getTranscript(sid);
                    setTranscript(t);
                } else {
                    const sess = await StorageService.getSession(sid);
                    if (sess?.transcript) setTranscript(sess.transcript);
                }
            }, 5000);
        } else {
            if (transPollInterval.current) clearInterval(transPollInterval.current);
        }
        return () => { if (transPollInterval.current) clearInterval(transPollInterval.current); };
    }, [isRecording, session.session_id]);

    // ── Back-press guard ──────────────────────────────────────────────────
    useEffect(() => {
        const unsub = navigation.addListener('beforeRemove', (e: any) => {
            if (!RecordingManager.isRecording) return;
            e.preventDefault();

            setAlertConfig({
                title: 'Recording in Progress',
                message: 'Recording continues in the background.\n\nWhat would you like to do?',
                actions: [
                    {
                        text: 'Keep Recording',
                        onPress: () => {
                            setAlertVisible(false);
                            navigation.dispatch(e.data.action);
                        },
                    },
                    {
                        text: 'Stop & Leave',
                        onPress: async () => {
                            setAlertVisible(false);
                            const sid = RecordingManager.sessionId;
                            await RecordingManager.stopRecording();
                            KeepAwake.deactivate();
                            if (sid) {
                                navigation.navigate('Session', { sessionId: sid });
                            } else {
                                navigation.dispatch(e.data.action);
                            }
                        },
                    },
                ],
            });
            setAlertVisible(true);
        });
        return unsub;
    }, [navigation]);

    // ── Listen for RECORDING_STOPPED from service ─────────────────────────
    useEffect(() => {
        const sub = DeviceEventEmitter.addListener('RECORDING_STOPPED', ({ sessionId }) => {
            KeepAwake.deactivate();
            if (sessionId) {
                (navigation.navigate as any)('Session', { sessionId });
            }
        });
        return () => sub.remove();
    }, []);

    // ── Typing effect ─────────────────────────────────────────────────────
    useEffect(() => {
        if (displayedTranscript.length < transcript.length) {
            const nextChar = transcript[displayedTranscript.length];
            const t = setTimeout(() => {
                setDisplayedTranscript(prev => prev + nextChar);
                scrollRef.current?.scrollToEnd({ animated: true });
            }, 30);
            return () => clearTimeout(t);
        }
    }, [transcript, displayedTranscript]);

    // ─────────────────────────────────────────────────────────────────────

    const startRecording = async () => {
        try {
            if (Platform.OS === 'android' && Platform.Version >= 33) {
                await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
            }

            const sid = Date.now().toString();
            const settings = await StorageService.getSettings();

            await StorageService.saveSession({
                id: sid,
                date: Date.now() / 1000,
                duration: 0,
                transcript: '',
                summary: '',
                preview: 'Recording…',
                status: 'processing',
                chunks: 0,
                processedChunks: 0,
            });

            if (!settings.isOffline) await ApiService.createSession();

            KeepAwake.activate();
            const started = await RecordingManager.startRecording(sid);
            if (!started) throw new Error('Microphone permission denied or hardware unavailable');

        } catch (e: any) {
            SessionStateService.setError(String(e?.message || e));
            setAlertConfig({
                title: 'Error',
                message: `Could not start recording:\n${e?.message || 'Unknown error'}`,
                actions: [{ text: 'OK' }],
            });
            setAlertVisible(true);
        }
    };

    const stopRecording = async () => {
        const sid = RecordingManager.sessionId;
        await RecordingManager.stopRecording();
        KeepAwake.deactivate();
        if (sid) {
            (navigation.navigate as any)('Session', { sessionId: sid });
        }
    };

    const elapsed = session.elapsed_time_sec;

    return (
        <View style={[styles.container, { backgroundColor: colors.bg }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.backText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Capture</Text>
                <View style={{ width: 44 }} />
            </View>

            {/* Timer & Waveform Card */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.timerContainer}>
                    <Text style={[styles.timerLabel, { color: colors.muted }]}>ELAPSED TIME</Text>
                    <Text style={[styles.timerText, { color: colors.text }]}>{fmtTime(elapsed)}</Text>
                </View>

                <View style={styles.waveformContainer}>
                    {waveAnims.map((anim, i) => (
                        <Animated.View key={i} style={[styles.waveBar, { height: anim, backgroundColor: colors.primary }]} />
                    ))}
                </View>

                <View style={styles.controlsRow}>
                    <TouchableOpacity
                        style={[
                            styles.actionBtn,
                            isRecording
                                ? { backgroundColor: isDark ? 'rgba(248,113,113,0.15)' : 'rgba(239,68,68,0.1)' }
                                : { backgroundColor: colors.primary },
                        ]}
                        onPress={isRecording ? stopRecording : startRecording}
                        activeOpacity={0.8}
                    >
                        <View style={styles.iconCircle}>
                            <View style={isRecording ? [styles.stopIcon, { backgroundColor: colors.danger }] : styles.recordIcon} />
                        </View>
                        <Text style={[styles.btnLabel, { color: isRecording ? colors.danger : '#FFF' }]}>
                            {isRecording ? 'STOP' : 'RECORD'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Live Transcript */}
            {isRecording && (
                <View style={styles.transcriptContainer}>
                    <View style={styles.listeningBar}>
                        <View style={styles.liveDot} />
                        <Text style={[styles.liveLabel, { color: colors.muted }]}>LISTENING LIVE…</Text>
                    </View>
                    <ScrollView ref={scrollRef} style={styles.transcriptScroll} contentContainerStyle={{ paddingBottom: 80 }}>
                        <Text style={[styles.transcriptText, { color: colors.text }]}>
                            {displayedTranscript || 'Waiting for audio…'}
                        </Text>
                    </ScrollView>
                </View>
            )}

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
    header: {
        paddingTop: Platform.OS === 'ios' ? 60 : 30,
        paddingHorizontal: 24,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 20,
    },
    backBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    backText: { fontSize: normalize(24) },
    headerTitle: { fontSize: normalize(18), fontWeight: 'bold' },

    card: {
        margin: 24, borderRadius: 16, padding: 32, alignItems: 'center', borderWidth: 1,
        shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.05, shadowRadius: 20, elevation: 3,
    },
    timerContainer: { alignItems: 'center', marginBottom: 30 },
    timerLabel: { fontSize: normalize(10), fontWeight: 'bold', letterSpacing: 2, marginBottom: 8 },
    timerText: { fontSize: normalize(56), fontWeight: 'bold', fontVariant: ['tabular-nums'] },

    waveformContainer: {
        flexDirection: 'row', alignItems: 'center', gap: 6, height: 100, marginBottom: 40,
        justifyContent: 'center', width: '100%',
    },
    waveBar: { width: 4, borderRadius: 2 },

    controlsRow: { width: '100%', alignItems: 'center' },
    actionBtn: {
        flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 24, paddingVertical: 10,
        borderRadius: 40, gap: 12, borderWidth: 1.5, borderColor: 'transparent',
    },
    iconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.3)', justifyContent: 'center', alignItems: 'center' },
    recordIcon: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFF' },
    stopIcon: { width: 14, height: 14, borderRadius: 3 },
    btnLabel: { fontSize: normalize(13), fontWeight: 'bold', letterSpacing: 1 },

    transcriptContainer: { flex: 1, paddingHorizontal: 24 },
    listeningBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22C55E' },
    liveLabel: { fontSize: normalize(12), fontWeight: 'bold', letterSpacing: 1 },
    transcriptScroll: { flex: 1 },
    transcriptText: { fontSize: normalize(18), lineHeight: 32, fontWeight: '500' },
});

export default RecordingScreen;
