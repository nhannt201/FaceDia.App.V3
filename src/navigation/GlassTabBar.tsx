import React, { useMemo, useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Platform,
  Animated,
} from 'react-native';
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
  [ScreenName.CHAT_TAB]: MessageCircle,
  [ScreenName.SETTINGS]: Settings,
};

const GlassTabBar = ({ state, descriptors, navigation }: BottomTabBarProps) => {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const bottomPadding = Math.max(
    insets.bottom,
    Platform.OS === 'android' ? 6 : 0,
  );

  // Per-tab scale animations — zoom from 0.5 → 1 when selected
  const scaleAnims = useRef(
    state.routes.map((_, i) => new Animated.Value(state.index === i ? 1 : 0)),
  ).current;

  useEffect(() => {
    state.routes.forEach((_, i) => {
      Animated.spring(scaleAnims[i], {
        toValue: state.index === i ? 1 : 0,
        useNativeDriver: true,
        speed: 20,
        bounciness: 8,
      }).start();
    });
  }, [state.index, scaleAnims, state.routes]);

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

            const animatedScale = scaleAnims[index].interpolate({
              inputRange: [0, 1],
              outputRange: [0.85, 1],
            });

            return (
              <TouchableOpacity
                key={route.key}
                onPress={onPress}
                style={styles.tab}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}>
                <Animated.View
                  style={[
                    styles.tabContent,
                    isFocused && styles.tabContentActive,
                    { transform: [{ scale: animatedScale }] },
                  ]}>
                  <IconComponent
                    size={20}
                    color={isFocused ? colors.primary : colors.textHint}
                    strokeWidth={isFocused ? 2.2 : 1.8}
                  />
                  <Text
                    style={[
                      styles.label,
                      {
                        color: isFocused ? colors.primary : colors.textHint,
                      },
                    ]}>
                    {label}
                  </Text>
                </Animated.View>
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
      paddingHorizontal: Spacing.md,
    },
    tabBarWrapper: {
      width: '100%',
      maxWidth: 260,
      borderRadius: 22,
      overflow: 'hidden',
      marginBottom: 2,
    },
    glassBackground: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 8,
    },
    tabBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-evenly',
      paddingVertical: Spacing.xs,
      paddingHorizontal: Spacing.sm,
    },
    tab: {
      alignItems: 'center',
      justifyContent: 'center',
      flex: 1,
      paddingVertical: 2,
    },
    tabContent: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 5,
      paddingHorizontal: 12,
      borderRadius: 16,
      overflow: 'hidden',
    },
    tabContentActive: {
      backgroundColor: colors.primaryLight,
      borderRadius: 16,
    },
    label: {
      ...Typography.small,
      marginTop: 2,
      fontSize: 10,
    },
  });

export default GlassTabBar;
