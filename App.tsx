import React from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { store } from '@/store/store';
import AppNavigator from '@/navigation/AppNavigator';
import { navigationRef } from '@/navigation/NavigationService';
import { ThemeProvider } from '@/theme/ThemeProvider';
import '@/i18n';
import Toast from 'react-native-toast-message';
import ThemedStatusBar from '@/components/atoms/ThemedStatusBar';

const App: React.FC = () => {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ThemeProvider>
          <NavigationContainer ref={navigationRef}>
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
