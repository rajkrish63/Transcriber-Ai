import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform, Share, Dimensions, TextInput } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import ApiService from '../services/ApiService';
import StorageService from '../services/StorageService';
import { generatePDF } from 'react-native-html-to-pdf';
import RNShare from 'react-native-share';
import { useAppTheme } from '../context/ThemeContext';
import { normalize, getLineHeight } from '../utils/typography';
import { TabSwitcher, AIChatButton, SpeakerCircle, CustomAlert, MultiSelectAlert, MarkdownView } from '../components/MeetMindComponents';

const { width } = Dimensions.get('window');

const SessionScreen = () => {
    const route = useRoute<any>();
    const navigation = useNavigation<any>();
    const { colors, isDark } = useAppTheme();
    const { sessionId } = route.params;

    const [transcript, setTranscript] = useState('');
    const [summary, setSummary] = useState('');
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(0); // 0: Summary, 1: Outline, 2: Transcript
    const [status, setStatus] = useState<any>({ stage: 'unknown', progress: 0 });
    const [session, setSession] = useState<any>(null);

    // Custom Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertConfig, setAlertConfig] = useState<any>({ title: '', message: '', actions: [] });

    // Multi-Select Share State
    const [multiSelectVisible, setMultiSelectVisible] = useState(false);
    const [selectedSections, setSelectedSections] = useState<string[]>(['summary', 'outline']);

    // Audio Player State
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
    const [searchQuery, setSearchQuery] = useState('');
    const audioRecorderPlayer = useRef(new AudioRecorderPlayer()).current;
    const swipeRef = useRef<ScrollView>(null);

    useEffect(() => {
        let interval: NodeJS.Timeout;
        const load = async () => {
            await fetchData();
            interval = setInterval(fetchData, 3000);
        };
        load();
        return () => {
            clearInterval(interval);
            audioRecorderPlayer.stopPlayer();
            audioRecorderPlayer.removePlayBackListener();
        };
    }, []);

    const renderMarkdownToHtml = (md: string) => {
        if (!md) return '';
        return md
            .replace(/^### (.*$)/gim, '<h3 style="color: #4A90D9; margin-top: 20px;">$1</h3>')
            .replace(/^## (.*$)/gim, '<h2 style="color: #4A90D9; border-bottom: 1px solid #E5E7EB; padding-bottom: 8px; margin-top: 24px;">$1</h2>')
            .replace(/^# (.*$)/gim, '<h1 style="color: #4A90D9;">$1</h1>')
            .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
            .replace(/\*(.*)\*/gim, '<em>$1</em>')
            .replace(/^\- (.*$)/gim, '<li style="margin-bottom: 4px;">$1</li>')
            .replace(/^\d+\. (.*$)/gim, '<li style="margin-bottom: 4px;">$1</li>')
            .replace(/\n/gim, '<br/>');
    };

    const fetchData = async () => {
        try {
            const settings = await StorageService.getSettings();
            const localSess = await StorageService.getSession(sessionId);
            setSession(localSess);
            let currentTranscript = localSess?.transcript || '';
            let currentSummary = localSess?.summary || '';

            if (currentTranscript) setTranscript(currentTranscript);
            if (currentSummary) setSummary(currentSummary);

            if (localSess?.duration) {
                setDuration(localSess.duration);
            }

            if (!settings.isOffline) {
                const s = await ApiService.getSessionStatus(sessionId);
                setStatus(s);
                const t = await ApiService.getTranscript(sessionId);
                setTranscript(t);
                const sum = await ApiService.getSummary(sessionId);
                setSummary(sum);
            } else {
                if (currentSummary) {
                    setStatus({ stage: 'done', progress: 100 });
                } else {
                    const processed = localSess?.processedChunks || 0;
                    const total = localSess?.chunks || 0;
                    setStatus({
                        stage: 'processing',
                        progress: total > 0 ? (processed / total) * 100 : 0,
                        processedChunks: processed,
                        totalChunks: total
                    });
                }
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleShareRequest = () => {
        setMultiSelectVisible(true);
    };

    const handleShare = async () => {
        if (selectedSections.length === 0) {
            setAlertConfig({
                title: "Selection Required",
                message: "Please select at least one section to share.",
                actions: [{ text: "OK" }]
            });
            setAlertVisible(true);
            return;
        }

        try {
            const timestamp = session?.date || (isNaN(Number(sessionId)) ? Date.now() / 1000 : Number(sessionId));
            const dStr = new Date(timestamp * 1000).toLocaleString();

            let sectionsHtml = '';

            // Enforce logical order: Summary -> Outline -> Transcript
            const sectionOrder = ['summary', 'outline', 'transcript'];

            sectionOrder.forEach(id => {
                if (!selectedSections.includes(id)) return;

                if (id === 'summary') {
                    sectionsHtml += `
                        <div class="section">
                            <div class="section-badge">Summary</div>
                            <div class="content">${renderMarkdownToHtml(summary) || 'No summary available.'}</div>
                        </div>`;
                } else if (id === 'outline') {
                    sectionsHtml += `
                        <div class="section">
                            <div class="section-badge">Outline</div>
                            <div class="content">${renderMarkdownToHtml(session?.outline) || 'No outline available.'}</div>
                        </div>`;
                } else if (id === 'transcript') {
                    sectionsHtml += `
                        <div class="section">
                            <div class="section-badge">Transcript</div>
                            <div class="content transcript">${renderMarkdownToHtml(transcript) || 'No transcript available.'}</div>
                        </div>`;
                }
            });

            const htmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <style>
                        body { 
                            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                            line-height: 1.5;
                            color: #374151;
                            padding: 30px;
                            max-width: 850px;
                            margin: 0 auto;
                        }
                        .header {
                            margin-bottom: 30px;
                            padding-bottom: 15px;
                            border-bottom: 2px solid #4A90D9;
                        }
                        .app-name {
                            font-weight: 800;
                            color: #4A90D9;
                            font-size: 13px;
                            text-transform: uppercase;
                            letter-spacing: 2px;
                            margin-bottom: 2px;
                        }
                        .title { 
                            font-size: 28px;
                            font-weight: 800;
                            color: #111827;
                            margin: 0;
                        }
                        .date {
                            color: #6B7280;
                            font-size: 13px;
                            margin-top: 4px;
                        }
                        .section {
                            margin-bottom: 25px;
                        }
                        .section-badge {
                            display: inline-block;
                            background: #4A90D9;
                            color: #FFFFFF;
                            padding: 2px 10px;
                            border-radius: 4px;
                            font-weight: 700;
                            font-size: 11px;
                            text-transform: uppercase;
                            letter-spacing: 0.5px;
                            margin-bottom: 10px;
                        }
                        .content {
                            font-size: 15px;
                            color: #374151;
                        }
                        .transcript {
                            font-family: ui-monospace, "Courier New", monospace;
                            font-size: 13px;
                            background: #F3F4F6;
                            padding: 15px;
                            border-radius: 8px;
                            border: 1px solid #E5E7EB;
                            white-space: pre-wrap;
                        }
                        h1, h2, h3 { color: #111827 !important; margin-top: 15px; margin-bottom: 10px; }
                        h2 { font-size: 20px; border-bottom: 1px solid #E5E7EB; padding-bottom: 5px; }
                        li { list-style-type: none; margin-bottom: 2px; }
                        li:before { content: "•"; color: #4A90D9; font-weight: bold; display: inline-block; width: 1em; margin-left: -1em; }
                        .footer {
                            margin-top: 40px;
                            padding-top: 20px;
                            border-top: 1px solid #E5E7EB;
                            text-align: center;
                            color: #9CA3AF;
                            font-size: 11px;
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="app-name">Transcriber AI</div>
                        <h1 class="title">Meeting Report</h1>
                        <div class="date">${dStr}</div>
                    </div>
                    ${sectionsHtml}
                    <div class="footer">
                        Generated securely by Transcriber AI
                    </div>
                </body>
                </html>`;

            const file = await generatePDF({ html: htmlContent, fileName: `Meeting_${sessionId}` });
            const rawPath: string = (file as any)?.filePath ?? '';
            if (!rawPath) return;

            await RNShare.open({
                title: `Meeting — ${dStr}`,
                url: `file://${rawPath}`,
                type: 'application/pdf',
                failOnCancel: false,
            });

            setMultiSelectVisible(false);
        } catch (error) {
            console.error(error);
        }
    };

    const handleDelete = async () => {
        setAlertConfig({
            title: "Delete Session",
            message: "Are you sure you want to delete this session? This action cannot be undone.",
            actions: [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        await StorageService.deleteSession(sessionId);
                        navigation.goBack();
                    }
                }
            ]
        });
        setAlertVisible(true);
    };

    const formatTime = (sec: number) => {
        const m = Math.floor(sec / 60).toString().padStart(2, '0');
        const s = Math.floor(sec % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    const seek = async (offset: number) => {
        const newTime = Math.max(0, Math.min(duration, currentTime + offset));
        await audioRecorderPlayer.seekToPlayer(newTime * 1000);
        setCurrentTime(newTime);
    };

    const onPlayPause = async () => {
        if (!session?.audioPath) return;

        try {
            if (isPlaying) {
                await audioRecorderPlayer.pausePlayer();
                setIsPlaying(false);
            } else {
                setIsPlaying(true);

                let path = session.audioPath;
                // Standardize Android paths: react-native-audio-recorder-player needs the file:// prefix
                // but some native layers might return it without. 
                if (Platform.OS === 'android' && !path.startsWith('file://')) {
                    path = 'file://' + path;
                }

                console.log('SessionScreen: Playing path:', path);

                // Quick filesystem check before playing
                const cleanPath = path.replace('file://', '');
                const exists = await StorageService.fileExists(cleanPath);
                if (!exists) {
                    throw new Error(`Audio file not found at: ${cleanPath}`);
                }

                await audioRecorderPlayer.startPlayer(path);
                // audioRecorderPlayer.setPlaybackSpeed(playbackSpeed); // Not supported in current stable version

                audioRecorderPlayer.addPlayBackListener((e) => {
                    if (e.currentPosition === e.duration) {
                        audioRecorderPlayer.stopPlayer();
                        setIsPlaying(false);
                    }
                    setCurrentTime(e.currentPosition / 1000);
                    setDuration(e.duration / 1000);
                    setProgress(e.currentPosition / e.duration);
                });
            }
        } catch (error) {
            console.error('Playback Error', error);
            setAlertConfig({
                title: "Playback Error",
                message: `Could not play the audio file.\nPath: ${session?.audioPath}\nError: ${error instanceof Error ? error.message : String(error)}`,
                actions: [{ text: "OK" }]
            });
            setAlertVisible(true);
            setIsPlaying(false);
        }
    };

    const renderAudioPlayer = () => (
        <View style={[styles.playerContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* AudioRecorderPlayer is non-visual, so no component here */}

            <View style={styles.playerRow}>
                <Text style={[styles.playerTime, { color: colors.textSecondary }]}>{formatTime(currentTime)}</Text>
                <View style={[styles.progressBarBg, { backgroundColor: colors.surface2 }]}>
                    <View style={[styles.progressBarFill, { width: `${(progress || 0) * 100}%`, backgroundColor: colors.primary }]} />
                </View>
                <Text style={[styles.playerTime, { color: colors.textSecondary }]}>-{formatTime(duration - currentTime)}</Text>
            </View>
            <View style={styles.playerControls}>
                {/* Speed toggle hidden as it's not supported in the current stable library version */}
                <View style={{ width: 40 }} />
                <View style={styles.mainControls}>
                    <TouchableOpacity style={styles.skipBtn} onPress={() => seek(-15)}><Text style={[styles.skipText, { color: colors.textSecondary }]}>↺ 15</Text></TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.playBtn, { backgroundColor: colors.primary }, !session?.audioPath && { opacity: 0.5 }]}
                        onPress={onPlayPause}
                        disabled={!session?.audioPath}
                    >
                        <Text style={styles.playIcon}>{isPlaying ? '⏸' : '▶'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.skipBtn} onPress={() => seek(15)}><Text style={[styles.skipText, { color: colors.textSecondary }]}>15 ↻</Text></TouchableOpacity>
                </View>
                <View style={{ width: 40 }} />
            </View>
        </View>
    );

    const renderSummaryTab = () => (
        <View style={styles.tabContent}>
            <View style={[styles.aiSection, { backgroundColor: colors.accentLight }]}>
                <View style={styles.aiHeader}>
                    <Text style={styles.aiSparkle}>✨</Text>
                    <Text style={[styles.aiTitle, { color: colors.accent }]}>AI Summary</Text>
                </View>
                <MarkdownView content={summary || "Summary is being generated by AI..."} />
            </View>

            {status?.stage === 'processing' && (
                <View style={[styles.progressCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.progressHeader}>
                        <Text style={[styles.progressTitle, { color: colors.text }]}>
                            {status.processedChunks !== undefined ? 'AI Analysis in Progress' : 'Summarizing...'}
                        </Text>
                        <Text style={[styles.progressValue, { color: colors.accent }]}>
                            {Math.round(status.progress || 0)}%
                        </Text>
                    </View>
                    <View style={[styles.analysisProgressBarBg, { backgroundColor: colors.surface2 }]}>
                        <View style={[styles.analysisProgressBarFill, { width: `${status.progress || 0}%`, backgroundColor: colors.accent }]} />
                    </View>
                    {status.processedChunks !== undefined && (
                        <Text style={[styles.progressDetail, { color: colors.muted }]}>
                            {status.totalChunks ? `Processing chunk ${status.processedChunks} of ${status.totalChunks}` : 'Initializing analysis...'}
                        </Text>
                    )}
                </View>
            )}
        </View>
    );

    const renderTranscriptTab = () => {
        const filteredTranscript = transcript
            .split('\n')
            .filter(line => line.toLowerCase().includes(searchQuery.toLowerCase()))
            .join('\n');

        return (
            <View style={styles.tabContent}>
                <View style={[styles.searchContainer, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
                    <Text style={{ fontSize: normalize(14), marginRight: 8 }}>🔍</Text>
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder="Search transcript..."
                        placeholderTextColor={colors.muted}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Text style={{ fontSize: normalize(12), color: colors.muted }}>✕</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <View style={styles.transcriptBlock}>
                    <View style={styles.speakerRow}>
                        <SpeakerCircle name="Speaker 1" color="#4A90D9" />
                        <View>
                            <Text style={[styles.speakerName, { color: colors.text }]}>Speaker 1</Text>
                            <Text style={[styles.speakerTime, { color: colors.textSecondary }]}>{formatTime(0)}</Text>
                        </View>
                    </View>
                    <Text style={[styles.transcriptBody, { color: colors.textSecondary }]}>
                        {filteredTranscript || (searchQuery ? "No matches found." : "No transcript available yet.")}
                    </Text>
                </View>
            </View>
        );
    };

    const renderOutlineTab = () => (
        <ScrollView style={styles.tabScroll}>
            <View style={styles.tabContent}>
                <View style={styles.markdownContainer}>
                    {session?.outline ? (
                        <MarkdownView content={session.outline} />
                    ) : (
                        <View style={styles.outlineItem}>
                            <View style={styles.outlineTimeline}>
                                <View style={[styles.outlineDot, { backgroundColor: colors.primary }]} />
                                <View style={[styles.outlineLine, { backgroundColor: colors.border }]} />
                            </View>
                            <View style={styles.outlineContent}>
                                <Text style={[styles.outlineHeading, { color: colors.text }]}>No Outline Yet</Text>
                                <Text style={[styles.outlineDesc, { color: colors.textSecondary }]}>The AI is still processing this session or the transcript was too short.</Text>
                            </View>
                        </View>
                    )}
                </View>
            </View>
        </ScrollView>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.bg }]}>
            {/* Nav Bar */}
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={[styles.backBtnText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <View style={styles.headerActions}>
                    <TouchableOpacity style={[styles.actionIcon, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleShareRequest}>
                        <Text>📤</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionIcon, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleDelete}>
                        <Text>🗑</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Sticky Header */}
            <View style={[styles.stickyHeader, { backgroundColor: colors.bg }]}>
                <Text style={[styles.mainTitle, { color: colors.text }]}>{summary ? "Meeting Summary" : `Session ${sessionId.substring(0, 8)}`}</Text>
                <Text style={[styles.dateText, { color: colors.textSecondary }]}>
                    {session?.date ? new Date(session.date * 1000).toLocaleString() : 'Recording in progress...'}
                </Text>
                {renderAudioPlayer()}
                <TabSwitcher
                    tabs={['Summary', 'Outline', 'Transcript']}
                    activeTab={activeTab}
                    onChange={(idx: number) => {
                        setActiveTab(idx);
                        swipeRef.current?.scrollTo({ x: idx * width, animated: true });
                    }}
                />
            </View>

            {/* Swipeable Content */}
            <ScrollView
                ref={swipeRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(e) => {
                    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
                    setActiveTab(idx);
                }}
                style={{ flex: 1 }}
            >
                <ScrollView style={{ width }} contentContainerStyle={{ paddingBottom: 100 }}>
                    {renderSummaryTab()}
                </ScrollView>
                <ScrollView style={{ width }} contentContainerStyle={{ paddingBottom: 100 }}>
                    {renderOutlineTab()}
                </ScrollView>
                <ScrollView style={{ width }} contentContainerStyle={{ paddingBottom: 100 }}>
                    {renderTranscriptTab()}
                </ScrollView>
            </ScrollView>

            <CustomAlert
                visible={alertVisible}
                title={alertConfig.title}
                message={alertConfig.message}
                actions={alertConfig.actions}
                onClose={() => setAlertVisible(false)}
            />

            <MultiSelectAlert
                visible={multiSelectVisible}
                title="Create PDF Report"
                message="Select sections to include in your PDF."
                options={[
                    { id: 'summary', label: 'AI Summary' },
                    { id: 'outline', label: 'Outline Highlights' },
                    { id: 'transcript', label: 'Full Transcript' }
                ]}
                selectedIds={selectedSections}
                onToggle={(id) => {
                    setSelectedSections(prev =>
                        prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
                    );
                }}
                onShare={handleShare}
                onCancel={() => setMultiSelectVisible(false)}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 50 : 20, paddingBottom: 10,
    },
    backBtnText: { fontSize: normalize(24) },
    headerActions: { flexDirection: 'row', gap: 15 },
    actionIcon: { width: 40, height: 40, borderRadius: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },

    stickyHeader: { paddingHorizontal: 20, paddingBottom: 10 },
    mainTitle: { fontSize: normalize(24), fontWeight: 'bold', marginBottom: 4 },
    dateText: { fontSize: normalize(14), marginBottom: 20 },

    playerContainer: { borderRadius: 20, padding: 16, marginBottom: 20, borderWidth: 1 },
    playerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
    playerTime: { fontSize: normalize(11), fontVariant: ['tabular-nums'] },
    progressBarBg: { flex: 1, height: 4, borderRadius: 2 },
    progressBarFill: { height: '100%', borderRadius: 2 },
    playerControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    speedToggle: { fontSize: normalize(12), fontWeight: '700', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    mainControls: { flexDirection: 'row', alignItems: 'center', gap: 25 },
    skipBtn: {},
    skipText: { fontSize: normalize(12), fontWeight: '600' },
    playBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    playIcon: { color: '#FFF', fontSize: 20 },
    moreIcon: { fontSize: normalize(20) },

    scrollContainer: { flex: 1 },
    tabScroll: { flex: 1 },
    tabContent: { padding: 20 },
    markdownContainer: {
        paddingBottom: 20
    },
    progressCard: {
        marginTop: 20, padding: 16, borderRadius: 16, borderWidth: 1, backgroundColor: '#FFF'
    },
    progressHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10
    },
    progressTitle: { fontSize: normalize(13), fontWeight: '700' },
    progressValue: { fontSize: normalize(13), fontWeight: 'bold' },
    analysisProgressBarBg: { height: 8, borderRadius: 4, width: '100%', overflow: 'hidden' },
    analysisProgressBarFill: { height: '100%' },
    progressDetail: { fontSize: normalize(11), marginTop: 8, textAlign: 'center' },
    searchContainer: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: 12,
        borderWidth: 1, height: 40, marginBottom: 15
    },
    searchInput: { flex: 1, fontSize: normalize(13), height: '100%' },
    aiSection: { borderRadius: 24, padding: 20, marginBottom: 20 },
    aiHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    aiSparkle: { fontSize: normalize(18), marginRight: 8 },
    aiTitle: { fontSize: normalize(16), fontWeight: '700' },

    todoSection: { marginTop: 10 },
    sectionTitle: { fontSize: normalize(18), fontWeight: '700', marginBottom: 15 },
    todoItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, marginRight: 12 },
    todoText: { fontSize: normalize(15), flex: 1 },

    transcriptBlock: { marginBottom: 25 },
    speakerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    speakerName: { fontSize: normalize(15), fontWeight: '700' },
    speakerTime: { fontSize: normalize(11) },
    transcriptBody: { fontSize: normalize(15), lineHeight: 24 },

    outlineItem: { flexDirection: 'row', gap: 15 },
    outlineTimeline: { alignItems: 'center' },
    outlineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
    outlineLine: { width: 2, flex: 1, marginVertical: 5 },
    outlineContent: { flex: 1, paddingBottom: 25 },
    outlineTime: { fontSize: normalize(11), fontWeight: '700', marginBottom: 4 },
    outlineHeading: { fontSize: normalize(16), fontWeight: '700', marginBottom: 4 },
    outlineDesc: { fontSize: normalize(14) },
});

export default SessionScreen;
