import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React, { useMemo, useCallback } from 'react';
import { Platform } from 'react-native';
import AppColors from '../constants/colors';
import { FONTS } from '../constants/typography';
import AboutScreen from '../screens/AboutScreen';
import HomeScreen from '../screens/HomeScreen';
import AnalysisScreen from '../screens/AnalysisScreen'; // Nhập màn hình phân tích
import { responsive } from '../utils/responsive';
import CustomTabBar from './CustomTabbar';
import { SCREENS } from './ScreenName';
import ChatBotScreen from '../screens/ChatBotScreen';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';

const Tab = createBottomTabNavigator();

// Map tất cả các tabs có thể có
const ALL_AVAILABLE_TABS = {
  HOME: {
    name: SCREENS.HOME,
    component: HomeScreen,
  },
  ANALYSIS: {
    name: SCREENS.ANALYSIS,
    component: AnalysisScreen,
  },
  CHATBOT: {
    name: SCREENS.CHATBOT,
    component: ChatBotScreen,
  },
  ABOUT: {
    name: SCREENS.ABOUT,
    component: AboutScreen,
  },
};

// Lấy danh sách tabs từ Firebase Remote Config
const getVisibleTabs = (): string[] => {
  try {
    const remoteConfig = getRemoteConfig(getApp());
    const tabsString = getValue(remoteConfig, 'visible_tabs').asString();

    if (tabsString) {
      // Parse string array từ Remote Config
      // Format: "HOME,ANALYSIS,CHATBOT,ABOUT" hoặc JSON array string
      try {
        // Try parse as JSON array first
        const parsed = JSON.parse(tabsString);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // Fallback: parse as comma-separated string
        return tabsString.split(',').map(tab => tab.trim());
      }
    }
  } catch (error) {
    console.log('Error getting visible tabs from Remote Config:', error);
  }

  // Default: hiển thị tất cả tabs
  return ['HOME', 'ANALYSIS', 'CHATBOT', 'ABOUT'];
};

const TabNavigator = () => {
  // Lấy danh sách tabs cần hiển thị từ Remote Config
  const visibleTabKeys = useMemo(() => getVisibleTabs(), []);

  // Filter và build tab screens dựa trên config
  const TAB_SCREENS = useMemo(() => {
    return visibleTabKeys
      .map(key => ALL_AVAILABLE_TABS[key as keyof typeof ALL_AVAILABLE_TABS])
      .filter(Boolean); // Loại bỏ undefined nếu có key không hợp lệ
  }, [visibleTabKeys]);

  // Tối ưu height cho tab bar để tránh Gesture Navigation Bar
  const tabBarHeight =
    Platform.OS === 'android'
      ? Math.max(responsive.heightPixel(64) + 5, 60) // Thêm 5px cho Gesture Navigation Bar
      : responsive.heightPixel(64);

  // Render custom tab bar
  const renderTabBar = useCallback(
    (props: any) => <CustomTabBar {...props} />,
    [],
  );

  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: AppColors.primary,
        tabBarInactiveTintColor: AppColors.subText,
        tabBarStyle: {
          paddingBottom: Platform.OS === 'android' ? 8 : 5,
          height: tabBarHeight,
        },
        tabBarLabelStyle: {
          fontSize: responsive.fontSize(11),
          fontFamily: FONTS.regular,
        },
        tabBarItemStyle: {
          borderRadius: 0,
          paddingVertical: 5,
        },
      }}
    >
      {TAB_SCREENS.map(screen => (
        <Tab.Screen
          key={screen.name}
          name={screen.name}
          component={screen.component}
        />
      ))}
    </Tab.Navigator>
  );
};

export default TabNavigator;
