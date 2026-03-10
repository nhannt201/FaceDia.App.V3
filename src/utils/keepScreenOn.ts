import { NativeModules, Platform } from 'react-native';

type KeepScreenOnNativeModule = {
    setEnabled?: (enabled: boolean) => Promise<boolean>;
};

const keepScreenOnModule = NativeModules.KeepScreenOnModule as
    | KeepScreenOnNativeModule
    | undefined;

export async function setKeepScreenOn(enabled: boolean): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await keepScreenOnModule?.setEnabled?.(enabled);
    } catch {
        // Ignore native failures to avoid blocking UI flows.
    }
}
