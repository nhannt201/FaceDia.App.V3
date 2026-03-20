import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { LightColors, DarkColors, ColorPalette } from '@/theme/colors';

const ThemeContext = createContext<ColorPalette>(LightColors);

export function useThemeColors(): ColorPalette {
  return useContext(ThemeContext);
}

export function useIsDarkMode(): boolean {
  const systemScheme = useColorScheme();
  const themeMode = useSelector((state: RootState) => state.settings.themeMode);
  if (themeMode === 'dark') return true;
  if (themeMode === 'light') return false;
  return systemScheme === 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const themeMode = useSelector((state: RootState) => state.settings.themeMode);

  const colors = useMemo(() => {
    if (themeMode === 'dark') return DarkColors;
    if (themeMode === 'light') return LightColors;
    // system
    return systemScheme === 'dark' ? DarkColors : LightColors;
  }, [themeMode, systemScheme]);

  return (
    <ThemeContext.Provider value={colors}>{children}</ThemeContext.Provider>
  );
}
