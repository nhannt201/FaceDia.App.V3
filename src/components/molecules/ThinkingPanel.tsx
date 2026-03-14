import React, { useEffect, useRef, useState } from 'react';
import {
    Animated,
    LayoutAnimation,
    Platform,
    StyleProp,
    StyleSheet,
    Text,
    TouchableOpacity,
    UIManager,
    View,
    ViewStyle,
} from 'react-native';
import { ChevronDown, Cloud } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { BorderRadius, Spacing } from '@/theme/spacing';

interface ThinkingPanelProps {
    thinking: string;
    isStreaming: boolean;
    compact?: boolean;
    onLayoutWillChange?: () => void;
    style?: StyleProp<ViewStyle>;
}

const ThinkingPanel: React.FC<ThinkingPanelProps> = ({
    thinking,
    isStreaming,
    compact = false,
    onLayoutWillChange,
    style,
}) => {
    const { t } = useTranslation();
    const colors = useThemeColors();
    const [expanded, setExpanded] = useState(isStreaming);
    const [bodyVisible, setBodyVisible] = useState(isStreaming);
    const prevStreamingRef = useRef(isStreaming);
    const bodyOpacity = useRef(new Animated.Value(isStreaming ? 1 : 0)).current;

    useEffect(() => {
        if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
    }, []);

    const animatePanel = () => {
        LayoutAnimation.configureNext({
            duration: 240,
            update: {
                type: LayoutAnimation.Types.easeInEaseOut,
            },
            create: {
                type: LayoutAnimation.Types.easeInEaseOut,
                property: LayoutAnimation.Properties.opacity,
            },
            delete: {
                type: LayoutAnimation.Types.easeInEaseOut,
                property: LayoutAnimation.Properties.opacity,
            },
        });
    };

    const fadeBodyIn = () => {
        Animated.timing(bodyOpacity, {
            toValue: 1,
            duration: 180,
            useNativeDriver: true,
        }).start();
    };

    const collapseBody = () => {
        onLayoutWillChange?.();
        Animated.timing(bodyOpacity, {
            toValue: 0,
            duration: 140,
            useNativeDriver: true,
        }).start(() => {
            animatePanel();
            setExpanded(false);
            setBodyVisible(false);
        });
    };

    const expandBody = () => {
        onLayoutWillChange?.();
        setBodyVisible(true);
        animatePanel();
        setExpanded(true);
        bodyOpacity.setValue(0);
        requestAnimationFrame(() => {
            fadeBodyIn();
        });
    };

    useEffect(() => {
        if (isStreaming) {
            if (!expanded || !bodyVisible) {
                expandBody();
            } else {
                fadeBodyIn();
            }
        }

        if (prevStreamingRef.current && !isStreaming) {
            const timer = setTimeout(() => {
                collapseBody();
            }, 700);
            return () => clearTimeout(timer);
        }

        prevStreamingRef.current = isStreaming;
    }, [isStreaming]);

    if (!thinking.trim()) return null;

    return (
        <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
                if (expanded) {
                    collapseBody();
                } else {
                    expandBody();
                }
            }}
            style={[
                styles.container,
                compact ? styles.containerCompact : null,
                {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                },
                style,
            ]}>
            <View style={styles.header}>
                <View style={styles.labelRow}>
                    <Cloud
                        size={compact ? 12 : 14}
                        color={colors.textSecondary}
                        strokeWidth={2}
                    />
                    <Text
                        style={[
                            compact ? styles.labelCompact : styles.label,
                            { color: colors.textSecondary },
                        ]}>
                        {isStreaming ? t('common.aiThinking') : t('common.aiThoughts')}
                    </Text>
                </View>
                <ChevronDown
                    size={compact ? 12 : 14}
                    color={colors.textSecondary}
                    strokeWidth={2}
                    style={expanded ? styles.chevronExpanded : undefined}
                />
            </View>
            {bodyVisible ? (
                <Animated.View style={{ opacity: bodyOpacity }}>
                    <Text
                        style={[
                            compact ? styles.bodyCompact : styles.body,
                            { color: colors.textPrimary },
                        ]}>
                        {thinking}
                    </Text>
                </Animated.View>
            ) : null}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        borderWidth: 1,
        borderRadius: BorderRadius.lg,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        marginBottom: Spacing.sm,
        width: '100%',
        minWidth: 0,
        overflow: 'hidden',
    },
    containerCompact: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: Spacing.sm,
        width: '100%',
        minWidth: 0,
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flex: 1,
        minWidth: 0,
    },
    label: {
        ...Typography.captionMedium,
        flex: 1,
        minWidth: 0,
    },
    labelCompact: {
        ...Typography.small,
        flex: 1,
        minWidth: 0,
    },
    body: {
        ...Typography.small,
        lineHeight: 18,
        marginTop: Spacing.xs,
        flexShrink: 1,
        minWidth: 0,
    },
    bodyCompact: {
        ...Typography.small,
        lineHeight: 16,
        marginTop: 4,
        flexShrink: 1,
        minWidth: 0,
    },
    chevronExpanded: {
        transform: [{ rotate: '180deg' }],
    },
});

export default ThinkingPanel;