package com.fivecanh.acnoryx.ml

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.play.core.assetpacks.AssetPackManager
import com.google.android.play.core.assetpacks.AssetPackManagerFactory
import com.google.android.play.core.assetpacks.AssetPackStateUpdateListener
import com.google.android.play.core.assetpacks.model.AssetPackStatus
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class AssetPackModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val assetPackManager: AssetPackManager by lazy {
        AssetPackManagerFactory.getInstance(reactContext)
    }
    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "AssetPackModule"

    /**
     * Check if an asset pack is already installed and available.
     */
    @ReactMethod
    fun isPackAvailable(packName: String, promise: Promise) {
        try {
            val location = assetPackManager.getPackLocation(packName)
            promise.resolve(location != null)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    /**
     * Get the absolute path to a file inside an installed asset pack.
     * Returns null if the pack is not installed.
     */
    @ReactMethod
    fun getAssetPackFilePath(packName: String, assetFileName: String, promise: Promise) {
        try {
            val location = assetPackManager.getPackLocation(packName)
            if (location == null) {
                promise.resolve(null)
                return
            }
            val filePath = File(location.assetsPath(), assetFileName).absolutePath
            promise.resolve(filePath)
        } catch (e: Exception) {
            promise.reject("ASSET_PATH_ERROR", e.message, e)
        }
    }

    /**
     * Copy a model file from an asset pack to the app's files directory.
     * This is needed because llama.rn requires a file path, not an asset path.
     * Returns the destination file path.
     */
    @ReactMethod
    fun copyModelToFiles(packName: String, assetFileName: String, destFileName: String, promise: Promise) {
        executor.execute {
            try {
                val destFile = File(reactApplicationContext.filesDir, destFileName)

                // Skip if already copied
                if (destFile.exists() && destFile.length() > 0) {
                    promise.resolve(destFile.absolutePath)
                    return@execute
                }

                val location = assetPackManager.getPackLocation(packName)
                if (location == null) {
                    promise.reject("NOT_AVAILABLE", "Asset pack not installed: $packName")
                    return@execute
                }

                val srcFile = File(location.assetsPath(), assetFileName)
                if (!srcFile.exists()) {
                    promise.reject("NOT_FOUND", "Asset file not found: $assetFileName in pack $packName")
                    return@execute
                }

                // Copy with progress
                val totalBytes = srcFile.length()
                var copiedBytes = 0L
                srcFile.inputStream().use { input ->
                    FileOutputStream(destFile).use { output ->
                        val buffer = ByteArray(65536)
                        var bytesRead: Int
                        while (input.read(buffer).also { bytesRead = it } != -1) {
                            output.write(buffer, 0, bytesRead)
                            copiedBytes += bytesRead
                        }
                    }
                }

                promise.resolve(destFile.absolutePath)
            } catch (e: Exception) {
                promise.reject("COPY_ERROR", e.message, e)
            }
        }
    }

    /**
     * Request download of an on-demand asset pack.
     * Emits 'assetPackProgress' events with {packName, status, bytesDownloaded, totalBytes}.
     */
    @ReactMethod
    fun requestAssetPack(packName: String, promise: Promise) {
        try {
            val listener = AssetPackStateUpdateListener { state ->
                if (state.name() != packName) return@AssetPackStateUpdateListener
                val params = Arguments.createMap().apply {
                    putString("packName", packName)
                    putInt("status", state.status())
                    putDouble("bytesDownloaded", state.bytesDownloaded().toDouble())
                    putDouble("totalBytes", state.totalBytesToDownload().toDouble())
                }
                reactApplicationContext
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("assetPackProgress", params)
            }

            assetPackManager.registerListener(listener)

            assetPackManager.fetch(listOf(packName))
                .addOnSuccessListener {
                    // Check if it's already completed (install-time packs complete immediately)
                    val location = assetPackManager.getPackLocation(packName)
                    if (location != null) {
                        assetPackManager.unregisterListener(listener)
                        promise.resolve(true)
                    }
                    // For on-demand, the listener will track progress
                    // We resolve when status becomes COMPLETED
                    var checkListener: AssetPackStateUpdateListener? = null
                    checkListener = AssetPackStateUpdateListener { state ->
                        if (state.name() != packName) return@AssetPackStateUpdateListener
                        when (state.status()) {
                            AssetPackStatus.COMPLETED -> {
                                checkListener?.let { assetPackManager.unregisterListener(it) }
                                promise.resolve(true)
                            }
                            AssetPackStatus.FAILED -> {
                                checkListener?.let { assetPackManager.unregisterListener(it) }
                                promise.reject("DOWNLOAD_FAILED", "Asset pack download failed: $packName")
                            }
                            AssetPackStatus.CANCELED -> {
                                checkListener?.let { assetPackManager.unregisterListener(it) }
                                promise.reject("DOWNLOAD_CANCELED", "Asset pack download canceled: $packName")
                            }
                            else -> { /* still in progress */ }
                        }
                    }
                    assetPackManager.registerListener(checkListener)
                }
                .addOnFailureListener { e ->
                    assetPackManager.unregisterListener(listener)
                    promise.reject("FETCH_ERROR", e.message, e)
                }
        } catch (e: Exception) {
            promise.reject("REQUEST_ERROR", e.message, e)
        }
    }

    /**
     * Cancel an ongoing asset pack download.
     */
    @ReactMethod
    fun cancelAssetPackRequest(packName: String, promise: Promise) {
        try {
            assetPackManager.cancel(listOf(packName))
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CANCEL_ERROR", e.message, e)
        }
    }

    // Required by NativeEventEmitter
    @ReactMethod
    fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) { }

    @ReactMethod
    fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Int) { }

    /**
     * Remove an asset pack (frees storage).
     */
    @ReactMethod
    fun removeAssetPack(packName: String, promise: Promise) {
        try {
            assetPackManager.removePack(packName)
                .addOnSuccessListener { promise.resolve(true) }
                .addOnFailureListener { e -> promise.reject("REMOVE_ERROR", e.message, e) }
        } catch (e: Exception) {
            promise.reject("REMOVE_ERROR", e.message, e)
        }
    }
}
