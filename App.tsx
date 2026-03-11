import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import {
  NavigationContainer,
  Theme,
  DefaultTheme,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import { store, RootState, AppDispatch } from '@/store/store';
import AppNavigator from '@/navigation/AppNavigator';
import { navigationRef } from '@/navigation/NavigationService';
import { ThemeProvider, useThemeColors } from '@/theme/ThemeProvider';
import { setAutoDownloadDone } from '@/store/slices/settingsSlice';
import {
  setDownloading,
  setDownloadProgress,
  setModelAvailable,
  setModelLoaded,
} from '@/store/slices/chatSlice';
import {
  isModelAvailable,
  downloadModel,
  initChat,
} from '@/services/chatService';
import '@/i18n';
import i18n from '@/i18n';
import Toast from 'react-native-toast-message';
import ThemedStatusBar from '@/components/atoms/ThemedStatusBar';

const AppContent: React.FC = () => {
  const colors = useThemeColors();
  const routeNameRef = useRef<string | undefined>(undefined);
  const dispatch = useDispatch<AppDispatch>();
  const autoDownloadDone = useSelector(
    (s: RootState) => s.settings.autoDownloadDone,
  );
  const language = useSelector((s: RootState) => s.settings.language);

  const chatModel = useSelector((s: RootState) => s.settings.chatModel);

  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language]);

  // Auto-download default model in background on first launch
  useEffect(() => {
    if (autoDownloadDone) {
      // Model already downloaded in a previous session – pre-load it
      (async () => {
        if (await isModelAvailable(chatModel)) {
          dispatch(setModelAvailable(true));
          const loaded = await initChat(chatModel);
          dispatch(setModelLoaded(loaded));
        }
      })();
      return;
    }
    let cancelled = false;
    const autoDownload = async () => {
      // Already downloaded? Just mark done and pre-load
      if (await isModelAvailable(chatModel)) {
        dispatch(setAutoDownloadDone(true));
        dispatch(setModelAvailable(true));
        const loaded = await initChat(chatModel);
        if (!cancelled) dispatch(setModelLoaded(loaded));
        return;
      }
      dispatch(setDownloading(true));
      dispatch(setDownloadProgress(0));
      const ok = await downloadModel(chatModel, progress => {
        if (!cancelled) dispatch(setDownloadProgress(progress));
      });
      if (!cancelled) {
        dispatch(setDownloading(false));
        if (ok) {
          dispatch(setAutoDownloadDone(true));
          dispatch(setModelAvailable(true));
          const loaded = await initChat(chatModel);
          if (!cancelled) dispatch(setModelLoaded(loaded));
        }
      }
    };
    autoDownload();
    return () => {
      cancelled = true;
    };
  }, [autoDownloadDone, dispatch, chatModel]);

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
