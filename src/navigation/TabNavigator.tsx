import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import { ScreenName } from '@/navigation/ScreenName';
import HomeScreen from '@/screens/HomeScreen';
import SettingsScreen from '@/screens/SettingsScreen';
import GlassTabBar from '@/navigation/GlassTabBar';

const Tab = createBottomTabNavigator();

const renderTabBar = (props: any) => <GlassTabBar {...props} />;

// Empty placeholder — Chat tab press is intercepted by listeners
const ChatPlaceholder = () => <View />;

const TabNavigator = () => {
  const { t } = useTranslation();

  return (
    <Tab.Navigator tabBar={renderTabBar} screenOptions={{ headerShown: false }}>
      <Tab.Screen
        name={ScreenName.HOME}
        component={HomeScreen}
        options={{ tabBarLabel: t('home.title') }}
      />
      <Tab.Screen
        name={ScreenName.CHAT_TAB}
        component={ChatPlaceholder}
        options={{ tabBarLabel: t('chat.title') }}
        listeners={({ navigation }) => ({
          tabPress: e => {
            e.preventDefault();
            navigation.navigate(ScreenName.CHAT);
          },
        })}
      />
      <Tab.Screen
        name={ScreenName.SETTINGS}
        component={SettingsScreen}
        options={{ tabBarLabel: t('settings.title') }}
      />
    </Tab.Navigator>
  );
};

export default TabNavigator;
