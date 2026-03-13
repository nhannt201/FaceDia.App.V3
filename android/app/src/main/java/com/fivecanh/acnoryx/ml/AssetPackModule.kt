package com.fivecanh.acnoryx.ml

import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.fivecanh.acnoryx.BuildConfig
import com.google.android.play.core.assetpacks.*
import com.google.android.play.core.assetpacks.model.AssetPackErrorCode
import com.google.android.play.core.assetpacks.model.AssetPackStatus
import java.io.File
import java.util.Locale
import java.util.concurrent.Executors

/**
 * React Native bridge for Google Play Asset Delivery.
 *
 * Debug builds  → scan models from app assets, chat model from filesDir (downloaded).
 * Release builds → all models from PAD packs (ml_scan_pack + ml_chat_pack).
 */
class AssetPackModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val TAG = "AssetPackModule"
        const val SCAN_PACK = "ml_scan_pack"
        const val CHAT_PACK = "ml_chat_pack"
        const val CHAT_MODEL_FILENAME = "acnoryx-chat.gguf"
        private const val CHAT_MODEL_ENC_FILENAME = "acnoryx-chat.gguf.enc"
        private const val DET_FILENAME = "model.onnx"
        private const val CLS_FILENAME = "model.tflite"
    }

    private var assetPackManager: AssetPackManager? = null
    private var activeListener: AssetPackStateUpdateListener? = null
    private val ioExecutor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "AssetPackModule"

    private fun getManager(): AssetPackManager {
        if (assetPackManager == null) {
            assetPackManager = AssetPackManagerFactory.getInstance(reactApplicationContext)
        }
        return assetPackManager!!
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    private fun unregisterActiveListener(manager: AssetPackManager) {
        activeListener?.let { manager.unregisterListener(it) }
        activeListener = null
    }

    private fun buildAssetPackErrorMessage(errorCode: Int): String {
        return when (errorCode) {
            AssetPackErrorCode.PACK_UNAVAILABLE ->
                "Google Play Asset Delivery pack is unavailable for this build. Update or reinstall the Play Store version that includes AI data packs."
            AssetPackErrorCode.NETWORK_ERROR ->
                "Google Play could not download AI data because of a network error. Check the connection and retry."
            AssetPackErrorCode.INSUFFICIENT_STORAGE ->
                "Not enough storage to download AI data packs. Free up space and retry."
            AssetPackErrorCode.ACCESS_DENIED ->
                "Google Play denied access to AI data packs for this account or install source."
            AssetPackErrorCode.APP_NOT_OWNED ->
                "This Google account does not own the app build required to download AI data packs."
            AssetPackErrorCode.API_NOT_AVAILABLE ->
                "Google Play Store is unavailable, so AI data packs cannot be downloaded on this device."
            else -> "Google Play Asset Delivery failed with error code $errorCode."
        }
    }

    private fun emitAssetPackProgress(state: AssetPackState) {
        val params = Arguments.createMap()
        params.putString("packName", state.name())
        params.putInt("status", state.status())
        params.putDouble("bytesDownloaded", state.bytesDownloaded().toDouble())
        params.putDouble("totalBytes", state.totalBytesToDownload().toDouble())
        val progress = if (state.totalBytesToDownload() > 0) {
            state.bytesDownloaded().toDouble() / state.totalBytesToDownload()
        } else 0.0
        params.putDouble("progress", progress)
        sendEvent("AssetPackProgress", params)
    }

    private fun getPadChatEncryptedFile(): File? {
        if (BuildConfig.DEBUG) return null
        val basePath = getManager().getPackLocation(CHAT_PACK)?.assetsPath() ?: return null
        val encFile = File("$basePath/chat/$CHAT_MODEL_ENC_FILENAME")
        return if (encFile.exists()) encFile else null
    }

    private fun getPadEncryptedPartFiles(baseDir: File, baseFilename: String): List<File> {
        val partPrefix = "$baseFilename.part-"
        val parts = baseDir.listFiles()?.filter { file ->
            file.isFile &&
                file.name.startsWith(partPrefix) &&
                file.name.endsWith(".enc")
        }?.sortedBy { it.name.lowercase(Locale.US) } ?: emptyList()

        if (parts.isNotEmpty()) {
            return parts
        }

        val singleFile = File(baseDir, "$baseFilename.enc")
        return if (singleFile.exists()) listOf(singleFile) else emptyList()
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for RN NativeEventEmitter
    }

    // ── Status check ──────────────────────────────────────────────────

    /**
     * Returns { scanReady, chatReady, chatModelPath? }
     */
    @ReactMethod
    fun getModelsStatus(promise: Promise) {
        try {
            val result = Arguments.createMap()

            if (BuildConfig.DEBUG) {
                // Debug: scan models always available (bundled in app assets)
                result.putBoolean("scanReady", true)

                // Chat model: check filesDir
                val chatFile = File(reactApplicationContext.filesDir, CHAT_MODEL_FILENAME)
                result.putBoolean("chatReady", chatFile.exists())
                if (chatFile.exists()) {
                    result.putString("chatModelPath", chatFile.absolutePath)
                }
            } else {
                // Release: check PAD pack locations
                val manager = getManager()
                val scanLoc = manager.getPackLocation(SCAN_PACK)
                val chatLoc = manager.getPackLocation(CHAT_PACK)

                // scanPackReady = PAD pack downloaded (needed so we can decrypt)
                result.putBoolean("scanPackReady", scanLoc != null)
                // scanReady = scan models decrypted into filesDir (ready to load)
                val detFile = File(reactApplicationContext.filesDir, DET_FILENAME)
                val clsFile = File(reactApplicationContext.filesDir, CLS_FILENAME)
                result.putBoolean("scanReady", detFile.exists() && clsFile.exists())

                // chatPackReady = PAD pack downloaded
                result.putBoolean("chatPackReady", chatLoc != null)
                // chatReady only when the decrypted file exists in filesDir.
                val decryptedChat = File(reactApplicationContext.filesDir, CHAT_MODEL_FILENAME)
                result.putBoolean("chatReady", decryptedChat.exists())

                if (scanLoc?.assetsPath() != null) {
                    result.putString("scanBasePath", scanLoc.assetsPath())
                }
                if (decryptedChat.exists()) {
                    result.putString("chatModelPath", decryptedChat.absolutePath)
                }
            }

            promise.resolve(result)
        } catch (e: Exception) {
            Log.e(TAG, "getModelsStatus failed", e)
            promise.reject("STATUS_ERROR", e.message, e)
        }
    }

    // ── Fetch / download ──────────────────────────────────────────────

    /**
     * Fetch PAD packs that are not yet available.
     * Resolves true when all packs are ready.
     * Sends "AssetPackProgress" events during download.
     *
     * In debug mode, resolves immediately (scan from assets, chat handled by JS).
     */
    @ReactMethod
    fun fetchModels(promise: Promise) {
        try {
            if (BuildConfig.DEBUG) {
                promise.resolve(true)
                return
            }

            val manager = getManager()
            val pendingPacks = linkedSetOf<String>()
            if (manager.getPackLocation(SCAN_PACK) == null) pendingPacks.add(SCAN_PACK)
            if (manager.getPackLocation(CHAT_PACK) == null) pendingPacks.add(CHAT_PACK)

            if (pendingPacks.isEmpty()) {
                promise.resolve(true)
                return
            }

            val packsToFetch = pendingPacks.filter { it == CHAT_PACK }
            var resolved = false

            fun rejectOnce(code: String, message: String, throwable: Throwable? = null) {
                if (resolved) return
                resolved = true
                unregisterActiveListener(manager)
                if (throwable != null) {
                    promise.reject(code, message, throwable)
                } else {
                    promise.reject(code, message)
                }
            }

            fun resolveOnce() {
                if (resolved) return
                resolved = true
                unregisterActiveListener(manager)
                promise.resolve(true)
            }

            fun handleState(state: AssetPackState, initialQuery: Boolean = false) {
                if (resolved) return
                if (state.name() !in pendingPacks) return

                emitAssetPackProgress(state)

                when (state.status()) {
                    AssetPackStatus.COMPLETED -> {
                        pendingPacks.remove(state.name())
                        if (pendingPacks.isEmpty()) {
                            resolveOnce()
                        }
                    }
                    AssetPackStatus.FAILED -> {
                        rejectOnce(
                            "FETCH_FAILED",
                            "Asset pack ${state.name()} failed to download from Google Play."
                        )
                    }
                    AssetPackStatus.CANCELED -> {
                        rejectOnce(
                            "FETCH_CANCELED",
                            "Google Play canceled downloading AI data pack ${state.name()}."
                        )
                    }
                    AssetPackStatus.WAITING_FOR_WIFI -> {
                        rejectOnce(
                            "WAITING_FOR_WIFI",
                            "Google Play is waiting for Wi-Fi before downloading AI data. Connect to Wi-Fi or allow cellular download in Play Store and retry."
                        )
                    }
                    AssetPackStatus.REQUIRES_USER_CONFIRMATION -> {
                        rejectOnce(
                            "REQUIRES_USER_CONFIRMATION",
                            "Google Play requires user confirmation before downloading AI data. Open this app from Play Store and approve the download, then retry."
                        )
                    }
                    AssetPackStatus.NOT_INSTALLED -> {
                        if (initialQuery && state.name() == SCAN_PACK) {
                            rejectOnce(
                                "FAST_FOLLOW_PENDING",
                                "Google Play is still preparing the scan AI pack after install. Wait a moment, keep the Play-installed app open, then retry."
                            )
                        }
                    }
                    AssetPackStatus.PENDING,
                    AssetPackStatus.DOWNLOADING,
                    AssetPackStatus.TRANSFERRING -> {
                        Log.d(TAG, "Waiting for asset pack ${state.name()} status=${state.status()}")
                    }
                    else -> {
                        Log.d(TAG, "Observed asset pack ${state.name()} status=${state.status()}")
                    }
                }
            }

            val listener = AssetPackStateUpdateListener { state ->
                handleState(state)
            }

            // Clean up previous listener if any
            unregisterActiveListener(manager)
            activeListener = listener
            manager.registerListener(listener)

            manager.getPackStates(pendingPacks.toList())
                .addOnSuccessListener { assetPackStates ->
                    for (packName in pendingPacks.toList()) {
                        assetPackStates.packStates()[packName]?.let { state ->
                            handleState(state, initialQuery = true)
                        }
                    }

                    if (resolved || pendingPacks.isEmpty()) {
                        resolveOnce()
                        return@addOnSuccessListener
                    }

                    if (packsToFetch.isEmpty()) {
                        Log.i(TAG, "Waiting for Play to finish fast-follow packs: $pendingPacks")
                        return@addOnSuccessListener
                    }

                    manager.fetch(packsToFetch)
                        .addOnSuccessListener { fetchedStates ->
                            for (packName in packsToFetch) {
                                fetchedStates.packStates()[packName]?.let { state ->
                                    handleState(state)
                                }
                            }
                        }
                        .addOnFailureListener { e ->
                            val errorCode = (e as? AssetPackException)?.errorCode
                            val code = when (errorCode) {
                                AssetPackErrorCode.PACK_UNAVAILABLE -> "PACK_UNAVAILABLE"
                                AssetPackErrorCode.NETWORK_ERROR -> "NETWORK_ERROR"
                                AssetPackErrorCode.INSUFFICIENT_STORAGE -> "INSUFFICIENT_STORAGE"
                                AssetPackErrorCode.ACCESS_DENIED -> "ACCESS_DENIED"
                                AssetPackErrorCode.APP_NOT_OWNED -> "APP_NOT_OWNED"
                                AssetPackErrorCode.API_NOT_AVAILABLE -> "PLAY_STORE_UNAVAILABLE"
                                else -> "FETCH_ERROR"
                            }
                            val message = if (errorCode != null) {
                                buildAssetPackErrorMessage(errorCode)
                            } else {
                                e.message ?: "Google Play Asset Delivery request failed."
                            }
                            rejectOnce(code, message, e)
                        }
                }
                .addOnFailureListener { e ->
                    val errorCode = (e as? AssetPackException)?.errorCode
                    val code = if (errorCode != null) "FETCH_STATE_ERROR" else "FETCH_ERROR"
                    val message = if (errorCode != null) {
                        buildAssetPackErrorMessage(errorCode)
                    } else {
                        e.message ?: "Could not query Google Play Asset Delivery state."
                    }
                    rejectOnce(code, message, e)
                }
        } catch (e: Exception) {
            Log.e(TAG, "fetchModels failed", e)
            promise.reject("FETCH_ERROR", e.message, e)
        }
    }

    // ── Path accessors ────────────────────────────────────────────────

    /**
     * Get the chat model absolute file path.
     *
     * Both debug and release: returns filesDir path if the file exists,
     * null otherwise.  In debug, [prepareChatModel] copies the model from
     * external app-specific storage (adb-pushable) into filesDir on first run.
     */
    @ReactMethod
    fun getChatModelPath(promise: Promise) {
        try {
            val chatFile = File(reactApplicationContext.filesDir, CHAT_MODEL_FILENAME)
            promise.resolve(if (chatFile.exists()) chatFile.absolutePath else null)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message, e)
        }
    }

    /**
     * Prepare the chat model in filesDir so llama.rn can load it by path.
     *
     * **Debug:** looks in internal `filesDir` first, then in the external
     * app-specific directory (`/sdcard/Android/data/pkg/files/` — writable
     * via `adb push` without root).  If found in external storage, copies to
     * filesDir and deletes the external copy.  Emits "ChatModelDecryptProgress"
     * events during the copy so the loading screen progress bar updates.
     * Resolves **null** if the model is not available (non-fatal — scan still works).
     *
     * **Release:** stream-decrypts from the PAD pack into filesDir.
     * Re-decrypts automatically when the pack ships a newer `.enc` file.
     *
     * Emits "ChatModelDecryptProgress" events with `{ progress: 0.0–1.0 }`.
     */
    @ReactMethod
    fun prepareChatModel(promise: Promise) {
        val chatFile = File(reactApplicationContext.filesDir, CHAT_MODEL_FILENAME)

        if (BuildConfig.DEBUG) {
            // Fast path: already in internal filesDir.
            if (chatFile.exists()) {
                promise.resolve(chatFile.absolutePath)
                return
            }

            // Check external app-specific storage — adb-pushable without root:
            //   adb push model.gguf /sdcard/Android/data/com.fivecanh.acnoryx/files/
            // If found, copy to internal filesDir on the IO executor (503 MB, emits progress).
            val extDir = reactApplicationContext.getExternalFilesDir(null)
            val extFile = if (extDir != null) File(extDir, CHAT_MODEL_FILENAME) else null

            if (extFile?.exists() != true) {
                // Not found anywhere — non-fatal, scan still works.
                promise.resolve(null)
                return
            }

            Log.i(TAG, "Copying chat model from external dir to filesDir: ${extFile.absolutePath}")
            ioExecutor.execute {
                try {
                    val total = extFile.length().toDouble()
                    var copied = 0L
                    val buf = ByteArray(65_536)
                    extFile.inputStream().use { inp ->
                        chatFile.outputStream().use { out ->
                            var n: Int
                            while (inp.read(buf).also { n = it } != -1) {
                                out.write(buf, 0, n)
                                copied += n
                                val progress = if (total > 0) copied / total else 0.0
                                val params = Arguments.createMap()
                                params.putDouble("progress", progress)
                                sendEvent("ChatModelDecryptProgress", params)
                            }
                        }
                    }
                    extFile.delete()
                    Log.i(TAG, "Chat model ready (debug copy): ${chatFile.absolutePath}")
                    promise.resolve(chatFile.absolutePath)
                } catch (e: Exception) {
                    chatFile.delete() // clean up partial write
                    Log.e(TAG, "Debug chat model copy failed", e)
                    promise.resolve(null) // non-fatal
                }
            }
            return
        }

        // Release: decrypt the chunk-encrypted model from PAD pack into filesDir.
        ioExecutor.execute {
            try {
                val basePath = getManager().getPackLocation(CHAT_PACK)?.assetsPath()
                val chatDir = if (basePath != null) File("$basePath/chat") else null
                val encFiles = if (chatDir != null) {
                    getPadEncryptedPartFiles(chatDir, CHAT_MODEL_FILENAME)
                } else {
                    emptyList()
                }

                if (encFiles.isEmpty()) {
                    promise.reject("NOT_READY", "PAD chat pack not available or .enc file missing")
                    return@execute
                }

                val newestEncTimestamp = encFiles.maxOf { it.lastModified() }
                if (chatFile.exists() && chatFile.lastModified() >= newestEncTimestamp) {
                    Log.d(TAG, "Chat model up-to-date: ${chatFile.absolutePath}")
                    promise.resolve(chatFile.absolutePath)
                    return@execute
                }

                Log.i(TAG, "Decrypting chat model from ${encFiles.size} part(s) → ${chatFile.absolutePath}")
                ModelSecurity.decryptEncryptedFilesToFile(
                    context = reactApplicationContext,
                    encFiles = encFiles,
                    destFile = chatFile,
                ) { progress ->
                    val params = Arguments.createMap()
                    params.putDouble("progress", progress.toDouble())
                    sendEvent("ChatModelDecryptProgress", params)
                }

                Log.i(TAG, "Chat model ready: ${chatFile.absolutePath}")
                promise.resolve(chatFile.absolutePath)
            } catch (t: Throwable) {
                Log.e(TAG, "prepareChatModel failed", t)
                promise.reject("DECRYPT_ERROR", t.message, t)
            }
        }
    }

    /**
     * Get the scan model files base path (for PAD in release).
     * Returns null in debug (native code loads from app assets directly).
     */
    @ReactMethod
    fun getScanBasePath(promise: Promise) {
        try {
            if (BuildConfig.DEBUG) {
                promise.resolve(null)
            } else {
                val loc = getManager().getPackLocation(SCAN_PACK)
                promise.resolve(loc?.assetsPath())
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message, e)
        }
    }

    /**
     * Stream-decrypt scan models from PAD pack into filesDir.
     *
     * After this resolves, AcneModelModule.loadModels() can load the
     * decrypted files from filesDir using memory-efficient file-based APIs.
     *
     * Emits "ScanModelDecryptProgress" events with `{ progress: 0.0–1.0, file: String }`.
     */
    @ReactMethod
    fun prepareScanModels(promise: Promise) {
        if (BuildConfig.DEBUG) {
            // Debug: scan models loaded from app assets — nothing to prepare.
            promise.resolve(true)
            return
        }

        ioExecutor.execute {
            try {
                val loc = getManager().getPackLocation(SCAN_PACK)
                val base = loc?.assetsPath()
                    ?: run {
                        promise.reject("NOT_READY", "ml_scan_pack PAD pack not available")
                        return@execute
                    }

                val filesDir = reactApplicationContext.filesDir
                val models = listOf(
                    "detection" to DET_FILENAME,
                    "classification" to CLS_FILENAME,
                )

                for ((idx, pair) in models.withIndex()) {
                    val (assetSubdir, destName) = pair
                    val encFiles = getPadEncryptedPartFiles(File("$base/$assetSubdir"), destName)
                    val destFile = File(filesDir, destName)
                    if (encFiles.isEmpty()) {
                        throw IllegalStateException("Encrypted scan model part(s) missing for $destName")
                    }
                    val newestEncTimestamp = encFiles.maxOf { it.lastModified() }

                    // Skip if already decrypted and up-to-date
                    if (destFile.exists() && destFile.lastModified() >= newestEncTimestamp) {
                        Log.d(TAG, "Scan model up-to-date: $destName")
                    } else {
                        Log.i(TAG, "Decrypting scan model from ${encFiles.size} part(s): $destName")
                        ModelSecurity.decryptEncryptedFilesToFile(
                            context = reactApplicationContext,
                            encFiles = encFiles,
                            destFile = destFile,
                        ) { progress ->
                            val params = Arguments.createMap()
                            // Overall progress: blend between the two files
                            val overall = (idx.toFloat() + progress) / models.size
                            params.putDouble("progress", overall.toDouble())
                            params.putString("file", destName)
                            sendEvent("ScanModelDecryptProgress", params)
                        }
                    }
                }

                Log.i(TAG, "All scan models ready in filesDir")
                promise.resolve(true)
            } catch (e: Exception) {
                Log.e(TAG, "prepareScanModels failed", e)
                promise.reject("DECRYPT_ERROR", e.message, e)
            }
        }
    }
}
