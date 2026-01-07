import { Platform, UIManager } from 'react-native';
import { isFabricEnabled } from './fabricUtils';
import logger from './logger';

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
            logger.debug(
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
    logger.debug('=== React Native Architecture Info ===');
    logger.debug(`Platform: ${Platform.OS}`);
    logger.debug(
      `Architecture: ${
        isFabricEnabled()
          ? 'New Architecture (Fabric)'
          : 'Legacy Architecture (Paper)'
      }`,
    );
    logger.debug(
      `Layout Animations: ${isFabricEnabled() ? 'Not Supported' : 'Supported'}`,
    );
    logger.debug('=====================================');
  }
};
