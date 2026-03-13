package com.fivecanh.acnoryx.ml

import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.fivecanh.acnoryx.BuildConfig
import com.google.android.play.core.assetpacks.*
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
            val packsToFetch = mutableListOf<String>()

            if (manager.getPackLocation(SCAN_PACK) == null) packsToFetch.add(SCAN_PACK)
            if (manager.getPackLocation(CHAT_PACK) == null) packsToFetch.add(CHAT_PACK)

            if (packsToFetch.isEmpty()) {
                promise.resolve(true)
                return
            }

            val pendingPacks = packsToFetch.toMutableSet()
            var resolved = false

            val listener = AssetPackStateUpdateListener { state ->
                if (resolved) return@AssetPackStateUpdateListener
                if (state.name() !in packsToFetch) return@AssetPackStateUpdateListener

                // Emit progress event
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

                when (state.status()) {
                    AssetPackStatus.COMPLETED -> {
                        pendingPacks.remove(state.name())
                        if (pendingPacks.isEmpty() && !resolved) {
                            resolved = true
                            manager.unregisterListener(activeListener!!)
                            activeListener = null
                            promise.resolve(true)
                        }
                    }
                    AssetPackStatus.FAILED -> {
                        if (!resolved) {
                            resolved = true
                            manager.unregisterListener(activeListener!!)
                            activeListener = null
                            promise.reject(
                                "FETCH_FAILED",
                                "Asset pack ${state.name()} failed to download"
                            )
                        }
                    }
                }
            }

            // Clean up previous listener if any
            activeListener?.let { manager.unregisterListener(it) }
            activeListener = listener
            manager.registerListener(listener)

            // Start fetch
            manager.fetch(packsToFetch)
                .addOnSuccessListener { assetPackStates ->
                    // Check if any packs are already completed after fetch
                    for (packName in packsToFetch) {
                        val packState = assetPackStates.packStates()[packName]
                        if (packState?.status() == AssetPackStatus.COMPLETED) {
                            pendingPacks.remove(packName)
                        }
                    }
                    if (pendingPacks.isEmpty() && !resolved) {
                        resolved = true
                        manager.unregisterListener(listener)
                        activeListener = null
                        promise.resolve(true)
                    }
                }
                .addOnFailureListener { e ->
                    if (!resolved) {
                        resolved = true
                        manager.unregisterListener(listener)
                        activeListener = null
                        promise.reject("FETCH_ERROR", e.message, e)
                    }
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
