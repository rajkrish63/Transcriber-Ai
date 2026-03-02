import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Platform, Dimensions } from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import StorageService from '../services/StorageService';
import OfflineService from '../services/OfflineService';
import { useAppTheme } from '../context/ThemeContext';
import { normalize } from '../utils/typography';
import { CustomAlert } from '../components/MeetMindComponents';

const { width } = Dimensions.get('window');

const StatItem = ({ val, label, colors }: any) => (
    <View style={styles.statLine}>
        <Text style={[styles.statValSmall, { color: colors.text }]}>{val}</Text>
        <Text style={[styles.statLblSmall, { color: colors.textSecondary }]}>{label}</Text>
    </View>
);

const SessionCard = ({ session, onPress, colors }: any) => {
    const timestamp = session.date || (isNaN(parseInt(session.id)) ? Date.now() / 1000 : parseInt(session.id));
    const d = new Date(timestamp * 1000);
    const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const isDone = session.status === 'done' || (session.transcript && session.summary);

    // Extract clean contextual title from summary
    const getTitle = () => {
        if (!session.summary) return `Session ${session.id.substring(0, 8)}`;
        const lines = session.summary.split('\n').map((l: string) => l.replace(/^[#*>\-\s]+/g, '').trim()).filter((l: string) => l.length > 3);
        // Find first meaningful line that isn't just a generic heading
        const meaningful = lines.find((l: string) => !l.toLowerCase().startsWith('meeting summary') && !l.toLowerCase().startsWith('summary'));
        return (meaningful || lines[0] || 'Meeting Summary').substring(0, 35);
    };

    return (
        <TouchableOpacity style={[styles.sessionCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={onPress}>
            <View style={styles.sessionRight}>
                <View style={styles.sessionTopRow}>
                    <Text style={[styles.sessionTitle, { color: colors.text }]} numberOfLines={1}>
                        {getTitle()}
                    </Text>
                    <Text style={[styles.sessionDate, { color: colors.textSecondary }]}>{dateStr}</Text>
                </View>

                <View style={styles.sessionBottomRow}>
                    <Text style={[styles.sessionDuration, { color: colors.muted }]}>
                        {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {session.duration ? `${Math.floor(session.duration / 60)}:${(session.duration % 60).toString().padStart(2, '0')}` : '00:00'} • {session.processedChunks || 0} chunks
                    </Text>
                    {isDone && <View style={[styles.doneBadge, { backgroundColor: colors.primaryLight }]}><Text style={[styles.doneText, { color: colors.primary }]}>Analyzed</Text></View>}
                </View>
            </View>
        </TouchableOpacity>
    );
};

const HomeScreen = () => {
    const navigation = useNavigation<any>();
    const isFocused = useIsFocused();
    const { colors, isDark } = useAppTheme();
    const [sessions, setSessions] = useState<any[]>([]);
    const [isResuming, setIsResuming] = useState(false);

    // Custom Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertConfig, setAlertConfig] = useState<any>({ title: '', message: '', actions: [] });

    useEffect(() => {
        if (isFocused) {
            loadSessions();
        }
    }, [isFocused]);

    const loadSessions = async () => {
        const stored = await StorageService.getSessions();
        // Sort by newest first
        const sorted = stored.sort((a, b) => {
            const timeA = a.date || parseInt(a.id);
            const timeB = b.date || parseInt(b.id);
            return timeB - timeA;
        });
        setSessions(sorted);
    };

    const totalMinutes = (sessions.reduce((acc, s) => acc + (s.duration || 0), 0) / 60).toFixed(0);
    const pendingCount = sessions.filter(s => s.transcript && !s.summary).length;

    const handleResume = async () => {
        setIsResuming(true);
        try {
            const count = await OfflineService.resumeAllPending();
            await loadSessions();
            setAlertConfig({
                title: 'Success',
                message: `${count} sessions are being processed in the background.`,
                actions: [{ text: 'OK' }]
            });
            setAlertVisible(true);
        } finally {
            setIsResuming(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.bg }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.bg }]}>
                <View>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Transcriber Ai</Text>
                    <View style={styles.summaryLine}>
                        <StatItem val={sessions.length} label="Captured" colors={colors} />
                    </View>
                </View>
                <TouchableOpacity style={[styles.settingsIcon, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => navigation.navigate('Settings')}>
                    <Text style={{ fontSize: 20 }}>⚙️</Text>
                </TouchableOpacity>
            </View>

            {/* Resume Banner */}
            {pendingCount > 0 && (
                <TouchableOpacity style={[styles.resumeBanner, { backgroundColor: colors.accent }]} onPress={handleResume} disabled={isResuming}>
                    <View style={styles.resumeLeft}>
                        <Text style={styles.resumeLabel}>✨ {pendingCount} Pending Analyses</Text>
                        <Text style={styles.resumeSub}>Tap to start AI summarization</Text>
                    </View>
                    {isResuming ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.resumeIcon}>▶</Text>}
                </TouchableOpacity>
            )}

            {/* List */}
            <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 120 }}>
                {sessions.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={[styles.emptyText, { color: colors.text }]}>No recordings yet.</Text>
                        <Text style={[styles.emptySub, { color: colors.textSecondary }]}>Your meeting transcripts will appear here.</Text>
                    </View>
                ) : (
                    sessions.map(s => (
                        <SessionCard key={s.id} session={s} onPress={() => navigation.navigate('Session', { sessionId: s.id })} colors={colors} />
                    ))
                )}
            </ScrollView>

            {/* Floating Action CTA */}
            <View style={styles.ctaContainer}>
                <TouchableOpacity
                    style={[styles.megaBtn, { backgroundColor: colors.text, shadowColor: isDark ? '#000' : colors.primary }]}
                    onPress={() => navigation.navigate('Recording')}
                >
                    <View style={styles.megaBtnInner}>
                        <Text style={styles.megaIcon}>🎙</Text>
                        <Text style={[styles.megaText, { color: colors.bg }]}>Start New Recording</Text>
                    </View>
                </TouchableOpacity>
            </View>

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
        paddingBottom: 24,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerTitle: { fontSize: normalize(22), fontWeight: 'bold', letterSpacing: -0.2 },
    summaryLine: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    statLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statValSmall: { fontSize: normalize(13), fontWeight: 'bold' },
    statLblSmall: { fontSize: normalize(13) },
    dot: { width: 3, height: 3, borderRadius: 1.5, marginHorizontal: 8 },
    settingsIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },

    resumeBanner: { marginHorizontal: 20, marginBottom: 20, padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    resumeLeft: { flex: 1 },
    resumeLabel: { fontSize: normalize(15), fontWeight: 'bold', color: '#FFF' },
    resumeSub: { fontSize: normalize(12), color: 'rgba(255,255,255,0.8)', marginTop: 2 },
    resumeIcon: { fontSize: normalize(18), color: '#FFF' },

    list: { flex: 1, paddingHorizontal: 20 },
    input: {
        borderRadius: 12, fontFamily: 'monospace', fontSize: normalize(13),
        padding: 10, marginTop: 6, width: '100%', borderWidth: 1,
    },
    sessionCard: {
        borderRadius: 16, padding: 16, marginBottom: 16,
        flexDirection: 'row', alignItems: 'center', gap: 16,
        borderWidth: 1,
    },
    sessionLeft: {},
    backBtn: {
        width: 32, height: 32, borderRadius: 12,
        borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    },
    sessionRight: { flex: 1 },
    sessionTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
    sessionTitle: { fontSize: normalize(16), fontWeight: 'bold', flex: 1, marginRight: 8 },
    sessionDate: { fontSize: normalize(12) },
    sessionPreview: { fontSize: normalize(13), marginBottom: 8 },
    sessionBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sessionDuration: { fontSize: normalize(11), fontWeight: '600' },
    doneBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
    doneText: { fontSize: normalize(10), fontWeight: 'bold', textTransform: 'uppercase' },

    emptyState: { marginTop: 100, alignItems: 'center' },
    emptyText: { fontSize: normalize(18), fontWeight: 'bold' },
    emptySub: { fontSize: normalize(14), marginTop: 8 },

    ctaContainer: { position: 'absolute', bottom: 40, left: 0, right: 0, paddingHorizontal: 24 },
    megaBtn: {
        height: 64, borderRadius: 16,
        shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 5,
    },
    megaBtnInner: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    megaIcon: { fontSize: 24 },
    megaText: { fontSize: normalize(16), fontWeight: '700' },
});

export default HomeScreen;
