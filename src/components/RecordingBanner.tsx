import React, { useEffect, useRef } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet, Animated, ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useRecordingSession } from '../context/RecordingContext';
import { useAppTheme } from '../context/ThemeContext';
import { normalize } from '../utils/typography';

const fmt = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
};

const RecordingBanner: React.FC = () => {
    const { session } = useRecordingSession();
    const navigation = useNavigation<any>();
    const { colors } = useAppTheme();
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const { state, elapsed_time_sec, progress_pct, stage, message, session_id } = session;
    const visible = state !== 'IDLE' && state !== 'STOPPED';

    // Pulse animation for the red dot while RECORDING
    useEffect(() => {
        if (state === 'RECORDING') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 0.2, duration: 600, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.stopAnimation();
            pulseAnim.setValue(1);
        }
    }, [state]);

    if (!visible) return null;

    const handleTap = () => {
        if (state === 'RECORDING') {
            navigation.navigate('Recording');
        } else if ((state === 'READY' || state === 'PROCESSING') && session_id) {
            navigation.navigate('Session', { sessionId: session_id });
            if (state === 'READY') {
                // Hide banner after user taps to view the completed session
                const SessionStateService = require('../services/SessionStateService').default;
                SessionStateService.resetSession();
            }
        } else if (state === 'ERROR') {
            const SessionStateService = require('../services/SessionStateService').default;
            SessionStateService.resetSession();
        }
    };

    const bgColor =
        state === 'RECORDING' ? '#1A1A2E' :
            state === 'ERROR' ? '#3B0000' :
                state === 'READY' ? '#003B1A' :
                    '#1A1A2E';

    const dotColor =
        state === 'RECORDING' ? '#F87171' :
            state === 'ERROR' ? '#F87171' :
                state === 'READY' ? '#4ADE80' :
                    '#60A5FA';

    return (
        <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleTap}
            style={[styles.banner, { backgroundColor: bgColor }]}
        >
            {/* Status dot / spinner */}
            {state === 'PROCESSING' || state === 'UPLOADING' ? (
                <ActivityIndicator size="small" color="#60A5FA" style={styles.icon} />
            ) : (
                <Animated.View style={[styles.dot, { backgroundColor: dotColor, opacity: state === 'RECORDING' ? pulseAnim : 1 }]} />
            )}

            {/* Text */}
            <View style={styles.textCol}>
                {state === 'RECORDING' && (
                    <>
                        <Text style={styles.title}>Recording in progress — Tap to return</Text>
                        <Text style={styles.sub}>{fmt(elapsed_time_sec)}</Text>
                    </>
                )}
                {(state === 'UPLOADING' || state === 'PROCESSING') && (
                    <>
                        <Text style={styles.title}>{stage ?? (state === 'UPLOADING' ? 'Uploading…' : 'Processing…')}</Text>
                        {progress_pct !== null && (
                            <Text style={styles.sub}>{progress_pct}%</Text>
                        )}
                    </>
                )}
                {state === 'READY' && (
                    <Text style={styles.title}>✅ Ready — Tap to view</Text>
                )}
                {state === 'ERROR' && (
                    <Text style={styles.title}>⚠️ {message || 'Error'}</Text>
                )}
            </View>

            {/* Progress bar for UPLOADING / PROCESSING */}
            {(state === 'UPLOADING' || state === 'PROCESSING') && progress_pct !== null && (
                <View style={styles.progressTrack}>
                    <View style={[styles.progressBar, { width: `${progress_pct}%` }]} />
                </View>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    banner: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
        zIndex: 999,
        elevation: 20,
        overflow: 'hidden',
    },
    icon: { marginRight: 10 },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 10,
    },
    textCol: { flex: 1 },
    title: {
        color: '#FFFFFF',
        fontSize: normalize(13),
        fontWeight: '600',
    },
    sub: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: normalize(11),
        marginTop: 1,
    },
    progressTrack: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 2,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    progressBar: {
        height: 2,
        backgroundColor: '#60A5FA',
    },
});

export default RecordingBanner;
