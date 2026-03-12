import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { ScreenName } from '@/navigation/ScreenName';
import TabNavigator from '@/navigation/TabNavigator';
import LoadingScreen from '@/screens/LoadingScreen';
import ScanScreen from '@/screens/ScanScreen';
import ResultScreen from '@/screens/ResultScreen';
import ChatScreen from '@/screens/ChatScreen';

const Stack = createStackNavigator();

const AppNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName={ScreenName.LOADING}
      screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ScreenName.LOADING} component={LoadingScreen} />
      <Stack.Screen name={ScreenName.MAIN_TAB} component={TabNavigator} />
      <Stack.Screen name={ScreenName.SCAN} component={ScanScreen} />
      <Stack.Screen name={ScreenName.RESULT} component={ResultScreen} />
      <Stack.Screen name={ScreenName.CHAT} component={ChatScreen} />
    </Stack.Navigator>
  );
};

export default AppNavigator;
