import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { StyleSheet } from 'react-native';
import AppColors from '../constants/colors';
import { FONTS } from '../constants/typography';
import AboutScreen from '../screens/AboutScreen';
import HomeScreen from '../screens/HomeScreen';
import AnalysisScreen from '../screens/AnalysisScreen'; // Nhập màn hình phân tích
import { responsive } from '../utils/responsive';
import CustomTabBar from './CustomTabbar';
import { SCREENS } from './ScreenName';
import ChatBotScreen from '../screens/ChatBotScreen';

const Tab = createBottomTabNavigator();

const TAB_SCREENS = [
  {
    name: SCREENS.HOME,
    component: HomeScreen,
  },
  {
    name: SCREENS.ANALYSIS,
    component: AnalysisScreen,
  },
  {
    name: SCREENS.CHATBOT,
    component: ChatBotScreen,
  },

  {
    name: SCREENS.ABOUT,
    component: AboutScreen,
  },
];

const TabNavigator = () => (
  <Tab.Navigator
    tabBar={props => <CustomTabBar {...props} />}
    screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: AppColors.primary,
      tabBarInactiveTintColor: AppColors.subText,
      tabBarStyle: styles.tabBar,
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

const styles = StyleSheet.create({
  tabBar: {
    paddingBottom: 5,
    height: responsive.heightPixel(64),
  },
  tabIcon: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
  },
});

export default TabNavigator;
