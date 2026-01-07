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
 * Helper function to schedule tasks using requestIdleCallback
 * Falls back to setTimeout for environments that don't support it
 */
const scheduleIdleTask = (callback: () => void): void => {
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(
      () => {
        callback();
      },
      { timeout: 5000 },
    );
  } else {
    setTimeout(callback, 0);
  }
};

/**
 * Initialize New Architecture support and suppress warnings
 * Breaks initialization into smaller tasks to avoid blocking the main thread
 */
export const initializeNewArchitectureSupport = (): void => {
  // Task 1: Check architecture and override UIManager if needed
  scheduleIdleTask(() => {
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
        } else {
          // Task 2: For legacy architecture, enable layout animations
          scheduleIdleTask(() => {
            if (UIManager.setLayoutAnimationEnabledExperimental) {
              UIManager.setLayoutAnimationEnabledExperimental(true);
            }
          });
        }
      }
    } catch (error) {
      if (__DEV__) {
        console.warn('Failed to initialize New Architecture support:', error);
      }
    }
  });

  // Task 3: Setup console warning suppression (in a separate idle task)
  scheduleIdleTask(() => {
    if (Platform.OS === 'android' && isFabricEnabled()) {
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
    }
  });
};

/**
 * Log architecture information
 * Scheduled as an idle task to not block main thread
 */
export const logArchitectureInfo = (): void => {
  if (__DEV__) {
    scheduleIdleTask(() => {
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
        `Layout Animations: ${
          isFabricEnabled() ? 'Not Supported' : 'Supported'
        }`,
      );
      console.log('=====================================');
    });
  }
};
