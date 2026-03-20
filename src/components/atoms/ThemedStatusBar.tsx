import React from 'react';
import { StatusBar } from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';

// With edgeToEdgeEnabled=true in gradle.properties, React Native handles
// transparent system bars natively. Avoid setting backgroundColor here
// because it triggers the deprecated StatusBarModule.setColor() API
// which causes Play Store warnings on Android 15 (API 35+).
const ThemedStatusBar = () => {
  const colors = useThemeColors();
  return <StatusBar barStyle={colors.statusBarStyle} translucent />;
};

export default ThemedStatusBar;
