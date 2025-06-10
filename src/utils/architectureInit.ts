import { Platform, UIManager } from 'react-native';
import { isFabricEnabled } from './fabricUtils';

/**
 * Initialize app with New Architecture compatibility settings
 * Call this in your App.tsx or index.js
 */
export const initializeNewArchitectureSupport = (): void => {
  if (Platform.OS === 'android') {
    // Suppress the setLayoutAnimationEnabledExperimental warning for New Architecture
    if (isFabricEnabled()) {
      // Override the method to prevent warnings in libraries
      const originalSetLayoutAnimation =
        UIManager.setLayoutAnimationEnabledExperimental;

      if (originalSetLayoutAnimation) {
        UIManager.setLayoutAnimationEnabledExperimental = (
          enabled: boolean,
        ) => {
          // Silently ignore the call in New Architecture
          if (__DEV__) {
            console.log(
              `[New Architecture] Layout animation ${
                enabled ? 'enable' : 'disable'
              } call ignored - not supported in Fabric`,
            );
          }
        };
      }
    } else {
      // For legacy architecture, enable layout animations as usual
      if (UIManager.setLayoutAnimationEnabledExperimental) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
      }
    }
  }
};

/**
 * Log architecture information for debugging
 */
export const logArchitectureInfo = (): void => {
  if (__DEV__) {
    console.log('=== React Native Architecture Info ===');
    console.log(`Platform: ${Platform.OS}`);
    console.log(
      `Architecture: ${
        isFabricEnabled()
          ? 'New Architecture (Fabric)'
          : 'Legacy Architecture (Paper)'
      }`,
    );
    console.log(
      `Layout Animations: ${isFabricEnabled() ? 'Not Supported' : 'Supported'}`,
    );
    console.log('=====================================');
  }
};
