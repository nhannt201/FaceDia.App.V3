package com.fivecanh.acnoryx.ml

import android.app.Activity
import android.view.WindowManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class KeepScreenOnModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "KeepScreenOnModule"

    @ReactMethod
    fun setEnabled(enabled: Boolean, promise: Promise) {
        val activity: Activity? = reactApplicationContext.getCurrentActivity()
        if (activity == null) {
            promise.resolve(false)
            return
        }

        activity.runOnUiThread {
            if (enabled) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
            promise.resolve(true)
        }
    }
}