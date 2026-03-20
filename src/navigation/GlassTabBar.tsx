import React, { useEffect, useMemo, useRef } from 'react';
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
import { Bot, Home, Settings } from 'lucide-react-native';
import { ScreenName } from '@/navigation/ScreenName';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';

const TAB_ICON_MAP: Record<string, React.ComponentType<any>> = {
  [ScreenName.HOME]: Home,
  [ScreenName.CHAT_TAB]: Bot,
  [ScreenName.SETTINGS]: Settings,
};

interface TabItemProps {
  route: { key: string; name: string };
  isFocused: boolean;
  onPress: () => void;
  label: string;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
}

const TabItem = ({
  route,
  isFocused,
  onPress,
  label,
  colors,
  styles,
}: TabItemProps) => {
  const scaleAnim = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: true,
      speed: 20,
      bounciness: 8,
    }).start();
  }, [isFocused, scaleAnim]);

  const IconComponent = TAB_ICON_MAP[route.name] || Home;

  const pillScale = scaleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <TouchableOpacity
      key={route.key}
      onPress={onPress}
      style={styles.tab}
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}>
      <View style={styles.tabContent}>
        {/* Animated pill background */}
        <Animated.View
          style={[
            styles.tabPill,
            {
              backgroundColor: colors.primaryLight,
              transform: [{ scaleX: pillScale }, { scaleY: pillScale }],
              opacity: scaleAnim,
            },
          ]}
        />
        <IconComponent
          size={18}
          color={isFocused ? colors.primary : colors.textHint}
          strokeWidth={isFocused ? 2.5 : 1.6}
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
      </View>
    </TouchableOpacity>
  );
};

const GlassTabBar = ({ state, descriptors, navigation }: BottomTabBarProps) => {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const bottomPadding =
    Math.max(insets.bottom, Platform.OS === 'android' ? 6 : 0) + Spacing.sm;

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

            const label = options.tabBarLabel
              ? String(options.tabBarLabel)
              : route.name;

            return (
              <TabItem
                key={route.key}
                route={route}
                isFocused={isFocused}
                onPress={onPress}
                label={label}
                colors={colors}
                styles={styles}
              />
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
      borderRadius: 999,
      overflow: 'hidden',
      marginBottom: 2,
    },
    glassBackground: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.surface,
      borderRadius: 999,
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
      paddingVertical: 4,
      paddingHorizontal: 6,
      gap: 2,
    },
    tab: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabContent: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 7,
      paddingHorizontal: 18,
      borderRadius: 999,
      overflow: 'hidden',
    },
    tabPill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 999,
    },
    label: {
      ...Typography.small,
      marginTop: 1,
      fontSize: 9,
      fontWeight: '700',
    },
  });

export default GlassTabBar;
