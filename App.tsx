import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar, Platform } from 'react-native';
import { store } from './src/store/store';
import AppNavigator from './src/navigation/AppNavigator';
import { navigationRef } from './src/navigation/NavigationService';
import './src/translations/i18n';
import {
  getRemoteConfig,
  fetchAndActivate,
  setConfigSettings,
} from '@react-native-firebase/remote-config';
import '@react-native-firebase/app-check';
import { getApp } from '@react-native-firebase/app';
// Import New Architecture compatibility utilities
import {
  initializeNewArchitectureSupport,
  logArchitectureInfo,
} from './src/utils/newArchitectureSupport';

const App: React.FC = () => {
  useEffect(() => {
    // Initialize New Architecture support to prevent warnings
    initializeNewArchitectureSupport();
    logArchitectureInfo();

    const appCheck = getApp().appCheck();
    const provider = appCheck.newReactNativeFirebaseAppCheckProvider();

    provider.configure({
      android: {
        provider: __DEV__ ? 'debug' : 'playIntegrity',
        debugToken: '992DF81B-D132-4576-AD3B-26C3B6D7CF12',
      },
    });

    appCheck
      .initializeAppCheck({
        provider,
        isTokenAutoRefreshEnabled: true,
      })
      .then(() => {
        console.log('App Check đã được khởi tạo thành công');
      })
      .catch(error => {
        console.error('Lỗi khi khởi tạo App Check:', error);
      });
  }, []);

  useEffect(() => {
    const remoteConfig = getRemoteConfig(getApp());

    setConfigSettings(remoteConfig, {
      minimumFetchIntervalMillis: 3600000, // 1 hour
    });

    fetchAndActivate(remoteConfig);
  }, []);

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <NavigationContainer ref={navigationRef}>
          {Platform.OS === 'android' && Platform.Version < 35 ? (
            <StatusBar
              barStyle="dark-content"
              backgroundColor="transparent"
              translucent
            />
          ) : (
            <StatusBar
              barStyle="dark-content"
              translucent
            />
          )}
          <AppNavigator />
        </NavigationContainer>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
