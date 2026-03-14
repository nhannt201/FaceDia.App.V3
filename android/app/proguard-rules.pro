# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:
-keep class com.imagepicker.** { *; }
-keep class com.facebook.react.** { *; }
-keepclassmembers class * extends com.facebook.react.bridge.JavaScriptModule { *; }
-keepclassmembers class * extends com.facebook.react.bridge.NativeModule { *; }
-keep class com.google.** { *; }

# R8/ProGuard: suppress missing JDK annotation classes used by error-prone
-dontwarn javax.lang.model.element.Modifier
-dontwarn com.google.errorprone.annotations.**
-dontwarn java.lang.reflect.AnnotatedType

# Keep ONNX Runtime
-keep class ai.onnxruntime.** { *; }
-dontwarn ai.onnxruntime.**

# Keep TensorFlow Lite
-keep class org.tensorflow.lite.** { *; }
-dontwarn org.tensorflow.lite.**

# Keep Lottie
-dontwarn com.airbnb.lottie.**
-keep class com.airbnb.lottie.** { *; }

# ── ML Model Protection ─────────────────────────────────────────────
# Allow R8 to fully obfuscate our ML pipeline classes (ModelSecurity,
# AcneDetector, AcneClassifier). Only the React Native bridge module
# needs its getName() and @ReactMethod methods kept.
-keep class com.fivecanh.acnoryx.ml.AcneModelModule { *; }
-keep class com.fivecanh.acnoryx.ml.AcneModelPackage { *; }
-keep class com.fivecanh.acnoryx.ml.AssetPackModule { *; }
-keep class com.fivecanh.acnoryx.ml.AssetPackPackage { *; }

# Keep zstd-jni — JNI native code accesses Java fields/methods by name.
# Without this R8 renames fields like srcPos/dstPos and the native lib crashes.
-keep class com.github.luben.zstd.** { *; }
-dontwarn com.github.luben.zstd.**

# Keep Play Asset Delivery
-keep class com.google.android.play.core.assetpacks.** { *; }
-dontwarn com.google.android.play.core.assetpacks.**
-dontwarn com.google.android.gms.common.annotation.NoNullnessRewrite

# Obfuscate string constants to hinder static analysis of encryption keys
-adaptresourcefilenames
-adaptresourcefilecontents
