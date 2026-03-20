import React from 'react';
import { Animated, Easing } from 'react-native';
import {
  createStackNavigator,
  CardStyleInterpolators,
} from '@react-navigation/stack';
import { ScreenName } from '@/navigation/ScreenName';
import TabNavigator from '@/navigation/TabNavigator';
import LoadingScreen from '@/screens/LoadingScreen';
import ScanScreen from '@/screens/ScanScreen';
import ResultScreen from '@/screens/ResultScreen';
import ChatScreen from '@/screens/ChatScreen';

const Stack = createStackNavigator();

// Smooth fade-scale for Loading → Home (logo shrink feel)
const loadingToHomeTransition = {
  gestureDirection: 'horizontal' as const,
  transitionSpec: {
    open: {
      animation: 'timing' as const,
      config: { duration: 400, easing: Easing.out(Easing.cubic) },
    },
    close: {
      animation: 'timing' as const,
      config: { duration: 300, easing: Easing.in(Easing.cubic) },
    },
  },
  cardStyleInterpolator: ({
    current,
  }: {
    current: { progress: Animated.AnimatedInterpolation<number> };
  }) => ({
    cardStyle: {
      opacity: current.progress,
      transform: [
        {
          scale: current.progress.interpolate({
            inputRange: [0, 1],
            outputRange: [1.05, 1],
          }),
        },
      ],
    },
  }),
};

const AppNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName={ScreenName.LOADING}
      screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ScreenName.LOADING} component={LoadingScreen} />
      <Stack.Screen
        name={ScreenName.MAIN_TAB}
        component={TabNavigator}
        options={loadingToHomeTransition}
      />
      <Stack.Screen
        name={ScreenName.SCAN}
        component={ScanScreen}
        options={{
          cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
        }}
      />
      <Stack.Screen
        name={ScreenName.RESULT}
        component={ResultScreen}
        options={{
          cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
        }}
      />
      <Stack.Screen
        name={ScreenName.CHAT}
        component={ChatScreen}
        options={{
          cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
        }}
      />
    </Stack.Navigator>
  );
};

export default AppNavigator;
