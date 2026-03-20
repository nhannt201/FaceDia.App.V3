package com.fivecanh.acnoryx.ml

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class AcneModelPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(
            AcneModelModule(reactContext),
            AssetPackModule(reactContext),
            KeepScreenOnModule(reactContext),
            DeviceInfoModule(reactContext),
            KeyProviderModule(reactContext),
        )
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
