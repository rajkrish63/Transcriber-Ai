import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View, ViewStyle, TextStyle, Modal, Animated, Easing } from 'react-native';
// Note: LinearGradient removed for now to avoid dependency issues. 
// Using solid brand colors for the professional look.
import { useAppTheme } from '../context/ThemeContext';
import { normalize } from '../utils/typography';

// --- BUTTONS ---

interface ButtonProps {
    title: string;
    onPress: () => void;
    style?: ViewStyle;
    textStyle?: TextStyle;
    disabled?: boolean;
    type?: 'primary' | 'secondary' | 'outline';
}

export const MeetMindButton = ({ title, onPress, style, textStyle, disabled, type = 'primary' }: ButtonProps) => {
    const { colors } = useAppTheme();
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled}
            activeOpacity={0.8}
            style={[
                styles.baseBtn,
                type === 'primary' ? { backgroundColor: colors.primary } :
                    (type === 'outline' ? { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.primary } : { backgroundColor: colors.primaryLight }),
                style
            ]}
        >
            <Text style={[
                styles.baseBtnText,
                type === 'primary' ? { color: '#FFF' } :
                    (type === 'outline' ? { color: colors.primary } : { color: colors.primary }),
                textStyle
            ]}>
                {title}
            </Text>
        </TouchableOpacity>
    );
};

// --- CHIPS & TAGS ---

export const SpeakerCircle = ({ name, color }: { name: string; color?: string }) => {
    const { colors } = useAppTheme();
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    return (
        <View style={[styles.speakerCircle, { backgroundColor: color || colors.primary }]}>
            <Text style={styles.speakerText}>{initials}</Text>
        </View>
    );
};

// --- AI COMPONENTS ---

export const AIChatButton = ({ onPress }: { onPress: () => void }) => {
    const { colors } = useAppTheme();
    return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.9} style={[styles.aiFabContainer, { shadowColor: colors.primary }]}>
            <View style={[styles.aiFabSolid, { backgroundColor: colors.accent }]}>
                <Text style={styles.aiIcon}>✨</Text>
                <Text style={styles.aiText}>AI Chat</Text>
            </View>
        </TouchableOpacity>
    );
};

// --- TABS ---

interface TabProps {
    tabs: string[];
    activeTab: number;
    onChange: (index: number) => void;
}

export const TabSwitcher = ({ tabs, activeTab, onChange }: TabProps) => {
    const { colors } = useAppTheme();
    return (
        <View style={[styles.tabContainer, { backgroundColor: colors.surface2 }]}>
            {tabs.map((tab, index) => (
                <TouchableOpacity
                    key={tab}
                    onPress={() => onChange(index)}
                    style={[styles.tabItem, activeTab === index && [styles.activeTabItem, { backgroundColor: colors.surface }]]}
                >
                    <Text style={[styles.tabLabel, { color: colors.muted }, activeTab === index && { color: colors.primary }]}>
                        {tab}
                    </Text>
                </TouchableOpacity>
            ))}
        </View>
    );
};

// --- ALERTS ---

interface AlertAction {
    text: string;
    onPress?: () => void;
    style?: 'default' | 'cancel' | 'destructive';
}

interface CustomAlertProps {
    visible: boolean;
    title: string;
    message: string;
    actions: AlertAction[];
    onClose?: () => void;
}

export const CustomAlert = ({ visible, title, message, actions, onClose }: CustomAlertProps) => {
    const { colors, isDark } = useAppTheme();

    if (!visible) return null;

    return (
        <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
            <View style={styles.alertOverlay}>
                <View style={[styles.alertContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.alertTitle, { color: colors.text }]}>{title}</Text>
                    <Text style={[styles.alertMessage, { color: colors.textSecondary }]}>{message}</Text>

                    <View style={styles.alertActions}>
                        {actions.map((action, idx) => (
                            <TouchableOpacity
                                key={idx}
                                style={[
                                    styles.alertActionBtn,
                                    action.style === 'destructive' ? { backgroundColor: 'rgba(239, 68, 68, 0.1)' } : (action.style === 'cancel' ? {} : { backgroundColor: colors.primaryLight }),
                                    { marginBottom: idx < actions.length - 1 ? 8 : 0 }
                                ]}
                                onPress={() => {
                                    if (action.onPress) action.onPress();
                                    if (onClose) onClose();
                                }}
                            >
                                <Text style={[
                                    styles.alertActionText,
                                    { color: action.style === 'destructive' ? colors.danger : (action.style === 'cancel' ? colors.muted : colors.primary) }
                                ]}>
                                    {action.text.toUpperCase()}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// --- MULTI-SELECT ALERT ---

interface MultiOption {
    id: string;
    label: string;
}

interface MultiSelectAlertProps {
    visible: boolean;
    title: string;
    message: string;
    options: MultiOption[];
    selectedIds: string[];
    onToggle: (id: string) => void;
    onShare: () => void;
    onCancel: () => void;
}

export const MultiSelectAlert = ({
    visible, title, message, options, selectedIds, onToggle, onShare, onCancel
}: MultiSelectAlertProps) => {
    const { colors } = useAppTheme();

    if (!visible) return null;

    return (
        <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
            <View style={styles.alertOverlay}>
                <View style={[styles.alertContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.alertTitle, { color: colors.text }]}>{title}</Text>
                    <Text style={[styles.alertMessage, { color: colors.textSecondary }]}>{message}</Text>

                    <View style={styles.optionsList}>
                        {options.map((option) => {
                            const isSelected = selectedIds.includes(option.id);
                            return (
                                <TouchableOpacity
                                    key={option.id}
                                    style={[styles.optionRow, { borderColor: colors.border }]}
                                    onPress={() => onToggle(option.id)}
                                >
                                    <View style={[
                                        styles.checkbox,
                                        { borderColor: isSelected ? colors.primary : colors.muted },
                                        isSelected && { backgroundColor: colors.primary }
                                    ]}>
                                        {isSelected && <Text style={styles.checkIcon}>✓</Text>}
                                    </View>
                                    <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <View style={styles.alertActions}>
                        <TouchableOpacity style={[styles.alertActionBtn, { backgroundColor: colors.primary, marginBottom: 8 }]} onPress={onShare}>
                            <Text style={[styles.alertActionText, { color: '#FFF' }]}>SHARE AS PDF</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.alertActionBtn} onPress={onCancel}>
                            <Text style={[styles.alertActionText, { color: colors.muted }]}>CANCEL</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// --- MARKDOWN VIEW ---

interface MarkdownViewProps {
    content: string;
    style?: ViewStyle;
}

export const MarkdownView = ({ content, style }: MarkdownViewProps) => {
    const { colors } = useAppTheme();

    if (!content) return null;

    // Simple line-by-line parser for headers, bold, and lists
    const lines = content.split('\n');

    const renderTextWithBold = (text: string, baseStyle: TextStyle) => {
        const parts = text.split(/(\*\*.*?\*\*)/g);
        return parts.map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return (
                    <Text key={i} style={[baseStyle, { fontWeight: '800', color: colors.text }]}>
                        {part.slice(2, -2)}
                    </Text>
                );
            }
            return <Text key={i} style={baseStyle}>{part}</Text>;
        });
    };

    return (
        <View style={[styles.mdContainer, style]}>
            {lines.map((line, index) => {
                const trimmed = line.trim();

                // Headers
                if (trimmed.startsWith('## ')) {
                    return (
                        <Text key={index} style={[styles.mdH2, { color: colors.text, borderBottomColor: colors.border }]}>
                            {trimmed.replace('## ', '')}
                        </Text>
                    );
                }
                if (trimmed.startsWith('### ')) {
                    return (
                        <Text key={index} style={[styles.mdH3, { color: colors.primary }]}>
                            {trimmed.replace('### ', '')}
                        </Text>
                    );
                }

                // List Items
                if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                    const text = trimmed.substring(2);
                    return (
                        <View key={index} style={styles.mdListItem}>
                            <Text style={[styles.mdBullet, { color: colors.primary }]}>•</Text>
                            <Text style={styles.mdListText}>
                                {renderTextWithBold(text, { color: colors.textSecondary, fontSize: normalize(15), lineHeight: 22 })}
                            </Text>
                        </View>
                    );
                }

                // Empty / Spacer
                if (!trimmed) {
                    return <View key={index} style={{ height: 10 }} />;
                }

                // Regular Paragraph
                return (
                    <Text key={index} style={styles.mdPara}>
                        {renderTextWithBold(trimmed, { color: colors.textSecondary, fontSize: normalize(15), lineHeight: 22 })}
                    </Text>
                );
            })}
        </View>
    );
};

const styles = StyleSheet.create({
    baseBtn: {
        height: 52,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
    },
    baseBtnText: {
        fontSize: normalize(16),
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    speakerCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    speakerText: {
        color: '#FFF',
        fontSize: normalize(12),
        fontWeight: 'bold',
    },
    aiFabContainer: {
        position: 'absolute',
        bottom: 30,
        right: 20,
        elevation: 8,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    aiFabSolid: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 30,
    },
    aiIcon: {
        fontSize: normalize(16),
        marginRight: 8,
    },
    aiText: {
        color: '#FFF',
        fontSize: normalize(14),
        fontWeight: 'bold',
    },
    tabContainer: {
        flexDirection: 'row',
        borderRadius: 16,
        padding: 4,
        marginVertical: 10,
    },
    tabItem: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 16,
    },
    activeTabItem: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    tabLabel: {
        fontSize: normalize(13),
        fontWeight: '600',
    },
    alertOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 30,
    },
    alertContainer: {
        width: '100%',
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 10,
    },
    alertTitle: {
        fontSize: normalize(20),
        fontWeight: '700',
        marginBottom: 12,
    },
    alertMessage: {
        fontSize: normalize(15),
        lineHeight: 22,
        marginBottom: 24,
    },
    alertActions: {
        flexDirection: 'column',
        width: '100%',
    },
    alertActionBtn: {
        width: '100%',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    alertActionText: {
        fontSize: normalize(13),
        fontWeight: '700',
        letterSpacing: 1,
    },
    optionsList: {
        marginBottom: 20,
    },
    optionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 0.5,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 2,
        marginRight: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkIcon: {
        color: '#FFF',
        fontSize: 12,
        fontWeight: 'bold',
    },
    optionLabel: {
        fontSize: normalize(15),
        fontWeight: '600',
    },

    // --- MARKDOWN STYLES ---
    mdContainer: {
        width: '100%',
    },
    mdH2: {
        fontSize: normalize(20),
        fontWeight: '800',
        marginTop: 20,
        marginBottom: 10,
        paddingBottom: 6,
        borderBottomWidth: 1,
    },
    mdH3: {
        fontSize: normalize(17),
        fontWeight: '700',
        marginTop: 15,
        marginBottom: 8,
    },
    mdListItem: {
        flexDirection: 'row',
        marginBottom: 8,
        paddingLeft: 4,
    },
    mdBullet: {
        fontSize: normalize(18),
        marginRight: 10,
        lineHeight: 22,
    },
    mdListText: {
        flex: 1,
    },
    mdPara: {
        marginBottom: 12,
    },
});
