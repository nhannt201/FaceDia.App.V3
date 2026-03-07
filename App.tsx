import React, { useCallback, useRef } from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getAnalytics, logScreenView } from '@react-native-firebase/analytics';
import { store } from '@/store/store';
import AppNavigator from '@/navigation/AppNavigator';
import { navigationRef } from '@/navigation/NavigationService';
import { ThemeProvider } from '@/theme/ThemeProvider';
import '@/i18n';
import Toast from 'react-native-toast-message';
import ThemedStatusBar from '@/components/atoms/ThemedStatusBar';

const App: React.FC = () => {
  const routeNameRef = useRef<string | undefined>(undefined);

  const onReady = useCallback(() => {
    routeNameRef.current = navigationRef.current?.getCurrentRoute()?.name;
  }, []);

  const onStateChange = useCallback(async () => {
    const previousRouteName = routeNameRef.current;
    const currentRouteName = navigationRef.current?.getCurrentRoute()?.name;
    if (previousRouteName !== currentRouteName && currentRouteName) {
      await logScreenView(getAnalytics(), {
        screen_name: currentRouteName,
        screen_class: currentRouteName,
      });
    }
    routeNameRef.current = currentRouteName;
  }, []);

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ThemeProvider>
          <NavigationContainer
            ref={navigationRef}
            onReady={onReady}
            onStateChange={onStateChange}>
            <ThemedStatusBar />
            <AppNavigator />
          </NavigationContainer>
          <Toast />
        </ThemeProvider>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
