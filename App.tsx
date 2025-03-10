import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'react-native';
import { store } from './src/store/store';
import AppNavigator from './src/navigation/AppNavigator';
import { navigationRef } from './src/navigation/NavigationService';
import './src/translations/i18n';
import {
  getRemoteConfig,
  fetchAndActivate,
  setConfigSettings,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import { initializeAppCheck } from '@react-native-firebase/app-check';

const App: React.FC = () => {
  useEffect(() => {
    const remoteConfig = getRemoteConfig(getApp());

    setConfigSettings(remoteConfig, {
      minimumFetchIntervalMillis: 3600000, // 1 hour
    });

    fetchAndActivate(remoteConfig);

    initializeAppCheck(getApp(), {
      provider: {
        native: {},
      },
      isTokenAutoRefreshEnabled: true,
    });
  }, []);
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <NavigationContainer ref={navigationRef}>
          <StatusBar
            barStyle="dark-content"
            backgroundColor="transparent"
            translucent
          />
          <AppNavigator />
        </NavigationContainer>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
