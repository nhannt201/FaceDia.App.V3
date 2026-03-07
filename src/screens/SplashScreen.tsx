import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useDispatch, useSelector } from 'react-redux';
import { ScreenName } from '@/navigation/ScreenName';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { initModels } from '@/services/mlService';
import {
  isModelAvailable as checkModelAvailable,
  downloadModel,
  initChat,
} from '@/services/chatService';
import {
  setModelAvailable,
  setModelLoaded,
  setDownloading,
  setDownloadProgress,
} from '@/store/slices/chatSlice';
import { AppDispatch, RootState } from '@/store/store';

interface Props {
  navigation: StackNavigationProp<any>;
}

const SplashScreen = ({ navigation }: Props) => {
  const colors = useThemeColors();
  const dispatch = useDispatch<AppDispatch>();
  const chatModel = useSelector((s: RootState) => s.settings.chatModel);

  useEffect(() => {
    const init = async () => {
      await initModels();

      // Auto-download default model if not available (runs in background)
      const available = await checkModelAvailable(chatModel);
      if (!available) {
        // Fire and forget - download continues in background
        dispatch(setDownloading(true));
        downloadModel(chatModel, progress => {
          dispatch(setDownloadProgress(progress));
        }).then(async success => {
          dispatch(setDownloading(false));
          if (success) {
            dispatch(setModelAvailable(true));
            const loaded = await initChat(chatModel);
            dispatch(setModelLoaded(loaded));
          }
        });
      } else {
        dispatch(setModelAvailable(true));
        const loaded = await initChat(chatModel);
        dispatch(setModelLoaded(loaded));
      }

      setTimeout(() => {
        navigation.replace(ScreenName.MAIN_TAB);
      }, 1200);
    };
    init();
  }, [navigation, dispatch, chatModel]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text style={styles.logo}>🔬</Text>
        <Text style={[styles.title, { color: colors.primary }]}>Acnoryx</Text>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>
          Offline acne scanner — privacy-first.
        </Text>
      </View>
      <Text style={[styles.footer, { color: colors.textHint }]}>
        © {new Date().getFullYear()} 5CANH APPS
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    fontSize: 72,
    marginBottom: 16,
  },
  title: {
    ...Typography.h1,
    marginBottom: 8,
  },
  tagline: {
    ...Typography.body,
  },
  footer: {
    ...Typography.small,
    marginBottom: 40,
  },
});

export default SplashScreen;
