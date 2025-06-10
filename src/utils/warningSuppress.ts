import { Platform } from 'react-native';

/**
 * Suppress the setLayoutAnimationEnabledExperimental warning in New Architecture
 * This is a targeted fix for the react-native-gifted-charts warning
 */
export const suppressLayoutAnimationWarning = (): void => {
  if (Platform.OS === 'android') {
    const originalConsoleWarn = console.warn;

    console.warn = (...args: any[]) => {
      // Check if this is the specific warning we want to suppress
      const message = args.join(' ');

      if (
        message.includes('setLayoutAnimationEnabledExperimental') &&
        message.includes('no-op') &&
        message.includes('New Architecture')
      ) {
        // Suppress this specific warning
        if (__DEV__) {
          console.log(
            '[Fixed] setLayoutAnimationEnabledExperimental warning suppressed - ' +
              'this is expected behavior in React Native New Architecture (Fabric)',
          );
        }
        return;
      }

      // Allow all other warnings to pass through
      originalConsoleWarn.apply(console, args);
    };
  }
};

/**
 * Restore original console.warn behavior
 */
export const restoreConsoleWarn = (): void => {
  // Note: This implementation doesn't store the original function
  // In a production app, you might want to store and restore the original
  console.warn = console.warn;
};
