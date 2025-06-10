import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform, UIManager } from 'react-native';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';

/**
 * Debug component to verify New Architecture support is working
 * This component can be temporarily added to any screen to test the fix
 */
export const NewArchitectureDebugInfo: React.FC = () => {
  const [architectureInfo, setArchitectureInfo] =
    useState<string>('Detecting...');
  const [layoutAnimationStatus, setLayoutAnimationStatus] =
    useState<string>('Testing...');

  useEffect(() => {
    // Detect architecture
    const detectArchitecture = () => {
      if (Platform.OS === 'android') {
        try {
          // Check for TurboModules (Fabric indicator)
          if ((global as any).__turboModuleProxy != null) {
            setArchitectureInfo('New Architecture (Fabric) ✅');
          } else {
            setArchitectureInfo('Legacy Architecture (Paper) ✅');
          }
        } catch (error) {
          setArchitectureInfo('Detection failed ❌');
        }
      } else {
        setArchitectureInfo('iOS - Architecture detection not implemented');
      }
    };

    // Test layout animation
    const testLayoutAnimation = () => {
      if (Platform.OS === 'android') {
        try {
          const originalConsoleWarn = console.warn;
          let warningDetected = false;

          console.warn = (message: string) => {
            if (message.includes('setLayoutAnimationEnabledExperimental')) {
              warningDetected = true;
            }
            originalConsoleWarn(message);
          };

          // Test the function
          if (UIManager.setLayoutAnimationEnabledExperimental) {
            UIManager.setLayoutAnimationEnabledExperimental(true);

            setTimeout(() => {
              console.warn = originalConsoleWarn;
              if (warningDetected) {
                setLayoutAnimationStatus(
                  'Warning detected ⚠️ - Fix may not be working',
                );
              } else {
                setLayoutAnimationStatus(
                  'No warnings detected ✅ - Fix is working',
                );
              }
            }, 100);
          } else {
            setLayoutAnimationStatus(
              'setLayoutAnimationEnabledExperimental not available',
            );
          }
        } catch (error) {
          setLayoutAnimationStatus('Test failed ❌');
        }
      } else {
        setLayoutAnimationStatus('iOS - Layout animation test not applicable');
      }
    };

    detectArchitecture();
    testLayoutAnimation();
  }, []);

  if (!__DEV__) {
    return null; // Only show in development
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🔧 New Architecture Debug Info</Text>
      <Text style={styles.info}>Platform: {Platform.OS}</Text>
      <Text style={styles.info}>Architecture: {architectureInfo}</Text>
      <Text style={styles.info}>Layout Animation: {layoutAnimationStatus}</Text>
      <Text style={styles.warning}>
        ⚠️ This debug component should be removed in production
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: AppColors.warning + '20',
    borderColor: AppColors.warning,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    margin: 16,
    borderStyle: 'dashed',
  },
  title: {
    ...Typography.bodyLargeSemiBold,
    color: AppColors.warning,
    marginBottom: 8,
  },
  info: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
    marginBottom: 4,
  },
  warning: {
    ...Typography.bodySmallRegular,
    color: AppColors.warning,
    marginTop: 8,
    fontStyle: 'italic',
  },
});
