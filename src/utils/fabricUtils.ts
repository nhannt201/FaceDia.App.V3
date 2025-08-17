import { Platform, UIManager } from 'react-native';

type GlobalWithTurbo = typeof globalThis & {
  __turboModuleProxy?: unknown;
};

export const isFabricEnabled = (): boolean => {
  if (Platform.OS !== 'android') return false;

  try {
    const g = globalThis as GlobalWithTurbo;
    if (g.__turboModuleProxy != null) return true;

    const ui = UIManager as any;
    if (ui && typeof ui.hasViewManagerConfig === 'function') return true;
  } catch (e) {
    // ignore
  }

  return false;
};

/**
 * Safely set UIManager.setLayoutAnimationEnabledExperimental if present
 */
export const safeSetLayoutAnimationEnabled = (enabled: boolean) => {
  try {
    if (UIManager.setLayoutAnimationEnabledExperimental) {
      (UIManager.setLayoutAnimationEnabledExperimental as any)(enabled);
    }
  } catch (e) {
    // ignore
  }
};

export default {
  isFabricEnabled,
  safeSetLayoutAnimationEnabled,
};
