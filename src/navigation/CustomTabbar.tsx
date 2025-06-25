import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppImages from '../assets/images';
import { SCREENS } from './ScreenName';
import { useTranslation } from 'react-i18next';
import { responsive } from '../utils/responsive';
import { FONTS, Typography } from '../constants/typography';
import AppColors from '../constants/colors';

const CustomTabBar = ({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // Tối ưu padding bottom để tránh Gesture Navigation Bar
  const paddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom + 5, 12) // Thêm 5px cho Gesture Navigation Bar, tối thiểu 12px
      : Math.max(insets.bottom, responsive.heightPixel(16));

  const getIcon = (isFocused: boolean, routeName: string) => {
    switch (routeName) {
      case SCREENS.HOME:
        return isFocused
          ? AppImages.tab_home_active
          : AppImages.tab_home_inactive;
      case SCREENS.ANALYSIS:
        return isFocused
          ? AppImages.tab_analysis_active
          : AppImages.tab_analysis;
      case SCREENS.CHATBOT:
        return isFocused ? AppImages.tab_chat_active : AppImages.tab_chat;
      case SCREENS.ABOUT:
        return isFocused ? AppImages.tab_info_active : AppImages.tab_info;
      default:
        return AppImages.tab_home_active;
    }
  };

  const getLabel = (routeName: string) => {
    switch (routeName) {
      case SCREENS.HOME:
        return t('home');
      case SCREENS.ANALYSIS:
        return t('analysis.name');
      case SCREENS.CHATBOT:
        return t('chatbot');
      case SCREENS.ABOUT:
        return t('about');
      default:
        return t('home');
    }
  };
  return (
    <View style={[styles.tabBar, { paddingBottom }]}>
      {state.routes.map((route: any, index: any) => {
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

        return (
          <TouchableOpacity
            key={index}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.title}
            onPress={onPress}
            style={styles.tab}
          >
            <Image
              resizeMode="contain"
              source={getIcon(isFocused, route.name)}
              style={styles.tabIcon}
            />
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[styles.tabText, isFocused && styles.tabTextFocused]}
            >
              {getLabel(route.name)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#fff',
    borderTopWidth: 0.5,
    borderTopColor: AppColors.stroke,
    paddingTop: responsive.heightPixel(16),
    // paddingBottom sẽ được set động trong component
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: responsive.widthPixel(4),
  },
  tabText: {
    ...Typography.tabBarLabel,
    width: '100%',
    textAlign: 'center',
  },
  tabTextFocused: {
    color: AppColors.primary,
    fontWeight: '500',
    fontFamily: FONTS.bold,
  },
  tabIcon: {
    width: responsive.widthPixel(20),
    height: responsive.widthPixel(20),
    marginBottom: responsive.heightPixel(4),
  },
});

export default CustomTabBar;
