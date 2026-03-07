import React, { useMemo } from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Home, MessageCircle, Settings } from 'lucide-react-native';
import { ScreenName } from '@/navigation/ScreenName';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';

const TAB_ICON_MAP: Record<string, React.ComponentType<any>> = {
    [ScreenName.HOME]: Home,
    [ScreenName.CHAT]: MessageCircle,
    [ScreenName.SETTINGS]: Settings,
};

const GlassTabBar = ({ state, descriptors, navigation }: BottomTabBarProps) => {
    const insets = useSafeAreaInsets();
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const bottomPadding = Math.max(
        insets.bottom,
        Platform.OS === 'android' ? 16 : 0,
    );

    return (
        <View style={[styles.container, { paddingBottom: bottomPadding }]}>
            <View style={styles.tabBarWrapper}>
                <View style={styles.glassBackground} />
                <View style={styles.tabBar}>
                    {state.routes.map((route, index) => {
                        const { options } = descriptors[route.key];
                        const isFocused = state.index === index;

                        const onPress = () => {
                            const event = navigation.emit({
                                type: 'tabPress',
                                target: route.key,
                                canPreventDefault: true,
                            });
                            if (!isFocused && !event.defaultPrevented) {
                                navigation.navigate(route.name);
                            }
                        };

                        const IconComponent = TAB_ICON_MAP[route.name] || Home;
                        const label = options.tabBarLabel
                            ? String(options.tabBarLabel)
                            : route.name;

                        return (
                            <TouchableOpacity
                                key={route.key}
                                onPress={onPress}
                                style={styles.tab}
                                accessibilityRole="button"
                                accessibilityState={isFocused ? { selected: true } : {}}>
                                <View
                                    style={[
                                        styles.iconContainer,
                                        isFocused && styles.iconContainerActive,
                                    ]}>
                                    <IconComponent
                                        size={20}
                                        color={isFocused ? colors.primary : colors.textHint}
                                        strokeWidth={isFocused ? 2.2 : 1.8}
                                    />
                                </View>
                                <Text
                                    style={[
                                        styles.label,
                                        isFocused ? styles.labelActive : styles.labelInactive,
                                    ]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>
        </View>
    );
};

const createStyles = (colors: ColorPalette) =>
    StyleSheet.create({
        container: {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: 'center',
            paddingHorizontal: Spacing.lg,
        },
        tabBarWrapper: {
            width: '100%',
            maxWidth: 360,
            borderRadius: 28,
            overflow: 'hidden',
            marginBottom: Spacing.xs,
        },
        glassBackground: {
            ...StyleSheet.absoluteFillObject,
            backgroundColor: colors.glass,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            shadowColor: colors.shadow,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.15,
            shadowRadius: 24,
            elevation: 12,
        },
        tabBar: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-evenly',
            paddingVertical: Spacing.sm,
            paddingHorizontal: Spacing.md,
        },
        tab: {
            alignItems: 'center',
            justifyContent: 'center',
            flex: 1,
            paddingVertical: 4,
        },
        iconContainer: {
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
        },
        iconContainerActive: {
            backgroundColor: colors.primaryLight,
            borderWidth: 1,
            borderColor: colors.glassBorder,
        },
        label: {
            ...Typography.small,
            marginTop: 2,
            fontSize: 11,
        },
        labelActive: {
            color: colors.primary,
            fontWeight: '600',
        },
        labelInactive: {
            color: colors.textHint,
        },
    });

export default GlassTabBar;
