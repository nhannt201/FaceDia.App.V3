import { LogBox } from 'react-native';

// Suppress third-party deprecation warnings that we have no control over.
LogBox.ignoreLogs([
  'InteractionManager has been deprecated',
  'setLayoutAnimationEnabledExperimental is currently a no-op',
]);

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Provider, useSelector } from 'react-redux';
import {
  NavigationContainer,
  Theme,
  DefaultTheme,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import { store } from '@/store/store';
import { RootState } from '@/store/store';
import AppNavigator from '@/navigation/AppNavigator';
import { navigationRef } from '@/navigation/NavigationService';
import { ThemeProvider, useThemeColors } from '@/theme/ThemeProvider';
import '@/i18n';
import i18n from '@/i18n';
import Toast from 'react-native-toast-message';
import ThemedStatusBar from '@/components/atoms/ThemedStatusBar';

const AppContent: React.FC = () => {
  const colors = useThemeColors();
  const routeNameRef = useRef<string | undefined>(undefined);
  const language = useSelector((s: RootState) => s.settings.language);

  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language]);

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
      fonts: DefaultTheme.fonts,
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
