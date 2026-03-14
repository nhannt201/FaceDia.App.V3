import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    Animated,
    TouchableOpacity,
} from 'react-native';
import LottieView from 'lottie-react-native';
import { RefreshCw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '@/theme/ThemeProvider';
import { useLoadingBootstrap } from '@/hooks/useLoadingBootstrap';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';

const LoadingScreen: React.FC = () => {
    const { t } = useTranslation();
    const colors = useThemeColors();
    const { displayProgress, hasError, progressWidth, retry, statusText } =
        useLoadingBootstrap();

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.content}>
                <LottieView
                    source={require('@/assets/animations/logo.json')}
                    autoPlay
                    loop
                    style={styles.logo}
                />

                <Text style={[styles.appName, { color: colors.textPrimary }]}>
                    Acnoryx
                </Text>

                <View style={styles.progressSection}>
                    <View
                        style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                        <Animated.View
                            style={[
                                styles.progressFill,
                                {
                                    width: progressWidth,
                                    backgroundColor: hasError ? colors.error : colors.primary,
                                },
                            ]}
                        />
                    </View>

                    <Text
                        style={[
                            styles.statusText,
                            { color: hasError ? colors.error : colors.textSecondary },
                        ]}>
                        {statusText}
                    </Text>

                    {hasError ? (
                        <TouchableOpacity
                            style={[styles.retryButton, { backgroundColor: colors.primary }]}
                            onPress={retry}
                            activeOpacity={0.7}>
                            <RefreshCw
                                size={16}
                                color={colors.textInverse}
                                strokeWidth={2.5}
                            />
                            <Text style={[styles.retryText, { color: colors.textInverse }]}>
                                {t('loading.retry')}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <Text style={[styles.percentText, { color: colors.textHint }]}>
                            {displayProgress}%
                        </Text>
                    )}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        alignItems: 'center',
        width: '80%',
    },
    logo: {
        width: 180,
        height: 180,
    },
    appName: {
        ...Typography.h2,
        marginTop: Spacing.md,
        marginBottom: Spacing.xxxl,
    },
    progressSection: {
        width: '100%',
        alignItems: 'center',
    },
    progressTrack: {
        width: '100%',
        height: 6,
        borderRadius: BorderRadius.full,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: BorderRadius.full,
    },
    statusText: {
        ...Typography.caption,
        marginTop: Spacing.md,
        textAlign: 'center',
    },
    percentText: {
        ...Typography.caption,
        marginTop: Spacing.xs,
    },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: Spacing.lg,
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.full,
        gap: Spacing.sm,
    },
    retryText: {
        ...Typography.captionMedium,
        fontWeight: '600',
    },
});

export default LoadingScreen;
