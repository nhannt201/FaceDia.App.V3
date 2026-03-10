package com.fivecanh.acnoryx.ml

import android.app.ActivityManager
import android.content.Context
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableNativeMap

class DeviceInfoModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "DeviceInfoModule"

    @ReactMethod
    fun getMemoryInfo(promise: Promise) {
        try {
            val activityManager =
                reactApplicationContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val memInfo = ActivityManager.MemoryInfo()
            activityManager.getMemoryInfo(memInfo)

            val map = WritableNativeMap()
            map.putDouble("totalMemMB", memInfo.totalMem / (1024.0 * 1024.0))
            map.putDouble("availMemMB", memInfo.availMem / (1024.0 * 1024.0))
            map.putBoolean("lowMemory", memInfo.lowMemory)
            map.putInt("cpuCores", Runtime.getRuntime().availableProcessors())
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("MEMORY_ERROR", e.message)
        }
    }
}
