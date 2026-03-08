import React, {useCallback, useMemo, useRef} from 'react';
import {Provider} from 'react-redux';
import {NavigationContainer, Theme} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {getAnalytics, logEvent} from '@react-native-firebase/analytics';
import {store} from '@/store/store';
import AppNavigator from '@/navigation/AppNavigator';
import {navigationRef} from '@/navigation/NavigationService';
import {ThemeProvider, useThemeColors} from '@/theme/ThemeProvider';
import '@/i18n';
import Toast from 'react-native-toast-message';
import ThemedStatusBar from '@/components/atoms/ThemedStatusBar';

const AppContent: React.FC = () => {
  const colors = useThemeColors();
  const routeNameRef = useRef<string | undefined>(undefined);

  const navTheme: Theme = useMemo(
    () => ({
      dark: colors.statusBarStyle === 'light-content',
      colors: {
        primary: colors.primary,
        background: colors.background,
        card: colors.card,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.error,
      },
    }),
    [colors],
  );

  const onReady = useCallback(() => {
    routeNameRef.current = navigationRef.current?.getCurrentRoute()?.name;
  }, []);

  const onStateChange = useCallback(async () => {
    const previousRouteName = routeNameRef.current;
    const currentRouteName = navigationRef.current?.getCurrentRoute()?.name;
    if (previousRouteName !== currentRouteName && currentRouteName) {
      await logEvent(getAnalytics(), 'screen_view', {
        screen_name: currentRouteName,
        screen_class: currentRouteName,
      });
    }
    routeNameRef.current = currentRouteName;
  }, []);

  return (
    <>
      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        onReady={onReady}
        onStateChange={onStateChange}>
        <ThemedStatusBar />
        <AppNavigator />
      </NavigationContainer>
      <Toast />
    </>
  );
};

const App: React.FC = () => {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
