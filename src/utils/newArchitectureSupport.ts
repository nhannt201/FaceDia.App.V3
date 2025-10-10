import { Platform, UIManager } from 'react-native';

/**
 * Simple and reliable New Architecture support utilities
 * This file consolidates all functionality to prevent import issues
 */

/**
 * Check if the app is running on New Architecture (Fabric)
 */
const isFabricEnabled = (): boolean => {
  if (Platform.OS === 'android') {
    try {
      type GlobalWithTurbo = typeof globalThis & {
        __turboModuleProxy?: unknown;
      };
      const g = globalThis as GlobalWithTurbo;

      // Check for TurboModules availability (most reliable Fabric indicator)
      if (g.__turboModuleProxy != null) {
        return true;
      }

      // Additional check for Fabric-specific UIManager properties
      const uiManager = UIManager as any;
      if (uiManager.hasViewManagerConfig) {
        return true;
      }

      return false;
    } catch (error) {
      return false;
    }
  }

  return false;
};

/**
 * Initialize New Architecture support and suppress warnings
 */
export const initializeNewArchitectureSupport = (): void => {
  try {
    if (Platform.OS === 'android') {
      if (isFabricEnabled()) {
        // Override setLayoutAnimationEnabledExperimental to prevent warnings
        if (UIManager.setLayoutAnimationEnabledExperimental) {
          UIManager.setLayoutAnimationEnabledExperimental = (
            enabled: boolean,
          ) => {
            // Silently ignore in New Architecture
            if (__DEV__) {
              console.log(
                `[New Architecture] Layout animation call ignored - Fabric doesn't support layout animations`,
              );
            }
          };
        }

        // Suppress console warnings for this specific issue
        const originalConsoleWarn = console.warn;
        console.warn = (...args: any[]) => {
          const message = args.join(' ');

          if (
            message.includes('setLayoutAnimationEnabledExperimental') &&
            (message.includes('no-op') || message.includes('New Architecture'))
          ) {
            // Suppress this warning
            return;
          }

          // Allow other warnings
          originalConsoleWarn.apply(console, args);
        };
      } else {
        // For legacy architecture, enable layout animations
        if (UIManager.setLayoutAnimationEnabledExperimental) {
          UIManager.setLayoutAnimationEnabledExperimental(true);
        }
      }
    }
  } catch (error) {
    if (__DEV__) {
      console.warn('Failed to initialize New Architecture support:', error);
    }
  }
};

/**
 * Log architecture information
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
