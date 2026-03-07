import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { ScreenName } from '@/navigation/ScreenName';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { initModels } from '@/services/mlService';

interface Props {
  navigation: StackNavigationProp<any>;
}

const SplashScreen = ({ navigation }: Props) => {
  const colors = useThemeColors();

  useEffect(() => {
    const init = async () => {
      await initModels();
      setTimeout(() => {
        navigation.replace(ScreenName.MAIN_TAB);
      }, 1200);
    };
    init();
  }, [navigation]);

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
