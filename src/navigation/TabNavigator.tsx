import React, { useRef, useCallback } from 'react';
import { View, Animated, Dimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import { ScreenName } from '@/navigation/ScreenName';
import HomeScreen from '@/screens/HomeScreen';
import AssistantScreen from '@/screens/AssistantScreen';
import SettingsScreen from '@/screens/SettingsScreen';
import GlassTabBar from '@/navigation/GlassTabBar';

const Tab = createBottomTabNavigator();
const SCREEN_WIDTH = Dimensions.get('window').width;

const renderTabBar = (props: React.ComponentProps<typeof GlassTabBar>) => (
  <GlassTabBar {...props} />
);

// Wraps each tab content with a horizontal slide animation
const SlideTabWrapper: React.FC<{
  children: React.ReactNode;
  index: number;
  activeIndex: Animated.Value;
}> = ({ children, index, activeIndex }) => {
  const translateX = activeIndex.interpolate({
    inputRange: [index - 1, index, index + 1],
    outputRange: [SCREEN_WIDTH * 0.15, 0, -SCREEN_WIDTH * 0.15],
    extrapolate: 'clamp',
  });
  const opacity = activeIndex.interpolate({
    inputRange: [index - 1, index, index + 1],
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });
  return (
    <Animated.View style={{ flex: 1, transform: [{ translateX }], opacity }}>
      {children}
    </Animated.View>
  );
};

const TabNavigator = () => {
  const { t } = useTranslation();
  const activeTabAnim = useRef(new Animated.Value(0)).current;
  const prevIndexRef = useRef(0);

  const handleTabChange = useCallback(
    (index: number) => {
      if (index === prevIndexRef.current) return;
      prevIndexRef.current = index;
      Animated.timing(activeTabAnim, {
        toValue: index,
        duration: 250,
        useNativeDriver: true,
      }).start();
    },
    [activeTabAnim],
  );

  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false, lazy: false }}
      screenListeners={{
        state: e => {
          const state = (e as { data?: { state?: { index?: number } } })?.data
            ?.state;
          if (state?.index != null) handleTabChange(state.index);
        },
      }}>
      <Tab.Screen
        name={ScreenName.HOME}
        options={{ tabBarLabel: t('home.title') }}>
        {() => (
          <SlideTabWrapper index={0} activeIndex={activeTabAnim}>
            <HomeScreen />
          </SlideTabWrapper>
        )}
      </Tab.Screen>
      <Tab.Screen
        name={ScreenName.CHAT_TAB}
        options={{ tabBarLabel: t('chat.title') }}>
        {() => (
          <SlideTabWrapper index={1} activeIndex={activeTabAnim}>
            <AssistantScreen />
          </SlideTabWrapper>
        )}
      </Tab.Screen>
      <Tab.Screen
        name={ScreenName.SETTINGS}
        options={{ tabBarLabel: t('settings.title') }}>
        {() => (
          <SlideTabWrapper index={2} activeIndex={activeTabAnim}>
            <SettingsScreen />
          </SlideTabWrapper>
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
};

export default TabNavigator;
