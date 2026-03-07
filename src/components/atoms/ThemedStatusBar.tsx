import React from 'react';
import { StatusBar, Platform } from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';

const ThemedStatusBar = () => {
    const colors = useThemeColors();

    if (Platform.OS === 'android' && Platform.Version < 35) {
        return (
            <StatusBar
                barStyle={colors.statusBarStyle}
                backgroundColor="transparent"
                translucent
            />
        );
    }

    return <StatusBar barStyle={colors.statusBarStyle} translucent />;
};

export default ThemedStatusBar;
