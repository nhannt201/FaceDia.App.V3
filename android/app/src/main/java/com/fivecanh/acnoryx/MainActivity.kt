package com.fivecanh.acnoryx

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

// Edge-to-edge is handled by React Native via edgeToEdgeEnabled=true
// in gradle.properties. Do NOT manually call setStatusBarColor,
// setNavigationBarColor, or setDecorFitsSystemWindows — those APIs
// are deprecated on Android 15 (API 35) and trigger Play Store warnings.
class MainActivity : ReactActivity() {

  override fun getMainComponentName(): String = "Acnoryx"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
