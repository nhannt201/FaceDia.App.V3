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
 * Per-variant config: which PAD pack, which asset subdirectory,
 * which encryption payload stem, and which filename in filesDir.
 */
private data class ChatVariantConfig(
    val packName: String,
    val assetSubDir: String,
    val payloadStem: String,
    val modelFilename: String
)

/**
 * React Native bridge for Google Play Asset Delivery.
 *
 * Debug builds  → scan models from app assets, chat model from filesDir (downloaded).
 * Release builds → all models from on-demand PAD packs (ml_scan_pack + ml_chat_fast_pack).
 */
class AssetPackModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val TAG = "AssetPackModule"
        const val SCAN_PACK = "ml_scan_pack"
        const val CHAT_PACK = "ml_chat_fast_pack"
        const val CHAT_STANDARD_PACK = "ml_chat_standard_pack"
        const val CHAT_FAST_PACK = "ml_chat_fast_pack"
        const val CHAT_MAX_PACK = "ml_chat_max_pack"
        const val CHAT_MODEL_FILENAME = "acnoryx-fast.gguf"
        const val CHAT_STANDARD_MODEL_FILENAME = "acnoryx-standard.gguf"
        const val CHAT_FAST_MODEL_FILENAME = "acnoryx-fast.gguf"
        const val CHAT_MAX_MODEL_FILENAME = "acnoryx-max.gguf"
        private const val DET_FILENAME = "model.onnx"
        private const val CLS_FILENAME = "model.tflite"
        private const val MODEL_COMPRESSION = "zstd"
        private const val DEBUG_PAYLOAD_DIR = "debug_payload"
        private const val CHAT_STANDARD_PAYLOAD_STEM = "chat-standard-data"
        private const val CHAT_PAYLOAD_STEM = "chat-fast-data"
        private const val CHAT_FAST_PAYLOAD_STEM = "chat-fast-data"
        private const val CHAT_MAX_PAYLOAD_STEM = "chat-max-data"
        private const val SCAN_DET_PAYLOAD_STEM = "scan-data-a"
        private const val SCAN_CLS_PAYLOAD_STEM = "scan-data-b"

        // Maps JS sizeId → download/decrypt config for each chat model variant
        private val CHAT_VARIANTS = mapOf(
            "acnoryx_standard" to ChatVariantConfig(CHAT_STANDARD_PACK, "chat-standard", CHAT_STANDARD_PAYLOAD_STEM, CHAT_STANDARD_MODEL_FILENAME),
            "acnoryx_fast" to ChatVariantConfig(CHAT_FAST_PACK, "chat-fast", CHAT_FAST_PAYLOAD_STEM, CHAT_FAST_MODEL_FILENAME),
            "acnoryx_max" to ChatVariantConfig(CHAT_MAX_PACK, "chat-max", CHAT_MAX_PAYLOAD_STEM, CHAT_MAX_MODEL_FILENAME)
        )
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

    private fun getShortNamedEncryptedPartFiles(baseDir: File, payloadStem: String): List<File> {
        val partRegex = Regex("^${Regex.escape(payloadStem)}-\\d{2}\\.bin$")
        val parts = baseDir.listFiles()?.filter { file ->
            file.isFile && partRegex.matches(file.name)
        }?.sortedBy { it.name.lowercase(Locale.US) } ?: emptyList()

        if (parts.isNotEmpty()) {
            return parts
        }

        val singleFile = File(baseDir, "$payloadStem.bin")
        return if (singleFile.exists()) listOf(singleFile) else emptyList()
    }

    private fun getEncryptedPayloadFiles(baseDir: File, payloadStem: String): List<File> {
        return getShortNamedEncryptedPartFiles(baseDir, payloadStem)
    }

    private fun getDebugPayloadRoot(): File? {
        val root = File(reactApplicationContext.filesDir, DEBUG_PAYLOAD_DIR)
        Log.d(
            TAG,
            "Debug payload root resolved: root=${root.absolutePath}, exists=${root.exists()}"
        )
        return root
    }

    private fun getDebugEncryptedPartFiles(relativeDir: String, payloadStem: String): List<File> {
        val root = getDebugPayloadRoot() ?: return emptyList()
        val dir = File(root, relativeDir)
        val nestedFiles = getEncryptedPayloadFiles(dir, payloadStem)
        val files = if (nestedFiles.isNotEmpty()) {
            nestedFiles
        } else {
            getEncryptedPayloadFiles(root, payloadStem)
        }
        Log.d(
            TAG,
            "Debug payload lookup: dir=${dir.absolutePath}, exists=${dir.exists()}, payloadStem=$payloadStem, files=${files.map { it.name }}"
        )
        return files
    }

    private fun getNewestLastModified(files: List<File>): Long {
        return files.maxOfOrNull { it.lastModified() } ?: 0L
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
            val filesDir = reactApplicationContext.filesDir
            val detFile = File(filesDir, DET_FILENAME)
            val clsFile = File(filesDir, CLS_FILENAME)
            val chatFile = File(filesDir, CHAT_MODEL_FILENAME)

            if (BuildConfig.DEBUG) {
                val debugDetParts = getDebugEncryptedPartFiles("scan/detection", SCAN_DET_PAYLOAD_STEM)
                val debugClsParts = getDebugEncryptedPartFiles("scan/classification", SCAN_CLS_PAYLOAD_STEM)
                val debugChatParts = getDebugEncryptedPartFiles("chat-fast", CHAT_PAYLOAD_STEM)
                val hasDebugScanPayload = debugDetParts.isNotEmpty() && debugClsParts.isNotEmpty()
                val hasDebugChatPayload = debugChatParts.isNotEmpty()
                val detUpToDate = detFile.exists() && detFile.lastModified() >= getNewestLastModified(debugDetParts)
                val clsUpToDate = clsFile.exists() && clsFile.lastModified() >= getNewestLastModified(debugClsParts)
                val chatUpToDate = chatFile.exists() && chatFile.lastModified() >= getNewestLastModified(debugChatParts)

                result.putBoolean("scanPackReady", hasDebugScanPayload)
                result.putBoolean("scanReady", hasDebugScanPayload && detUpToDate && clsUpToDate)
                result.putBoolean("chatPackReady", hasDebugChatPayload)
                result.putBoolean("chatReady", if (hasDebugChatPayload) chatUpToDate else chatFile.exists())
                // Also report non-default variant file presence (relevant once user downloaded them)
                result.putBoolean("chatFastReady", File(filesDir, CHAT_FAST_MODEL_FILENAME).exists())
                result.putBoolean("chatMaxReady", File(filesDir, CHAT_MAX_MODEL_FILENAME).exists())
                if (chatFile.exists()) {
                    result.putString("chatModelPath", chatFile.absolutePath)
                }
                Log.d(
                    TAG,
                    "Debug status: scanPackReady=$hasDebugScanPayload scanReady=${result.getBoolean("scanReady")} chatPackReady=$hasDebugChatPayload chatReady=${result.getBoolean("chatReady")}"
                )
            } else {
                // Release: check PAD pack locations
                val manager = getManager()
                val scanLoc = manager.getPackLocation(SCAN_PACK)
                val chatLoc = manager.getPackLocation(CHAT_PACK)

                // scanPackReady = PAD pack downloaded (needed so we can decrypt)
                result.putBoolean("scanPackReady", scanLoc != null)
                // scanReady = scan models decrypted into filesDir (ready to load)
                result.putBoolean("scanReady", detFile.exists() && clsFile.exists())

                // chatPackReady = PAD pack downloaded
                result.putBoolean("chatPackReady", chatLoc != null)
                // chatReady only when the decrypted file exists in filesDir.
                result.putBoolean("chatReady", chatFile.exists())
                result.putBoolean("chatFastReady", File(filesDir, CHAT_FAST_MODEL_FILENAME).exists())
                result.putBoolean("chatMaxReady", File(filesDir, CHAT_MAX_MODEL_FILENAME).exists())

                if (scanLoc?.assetsPath() != null) {
                    result.putString("scanBasePath", scanLoc.assetsPath())
                }
                if (chatFile.exists()) {
                    result.putString("chatModelPath", chatFile.absolutePath)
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

            val packsToFetch = pendingPacks.toList()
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
                    AssetPackStatus.NOT_INSTALLED -> Unit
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
     * Returns the filesDir path for a specific model size, or null if not yet decrypted.
     * sizeId: "acnoryx_standard" | "acnoryx_fast" | "acnoryx_max"
     */
    @ReactMethod
    fun getChatModelPathForSize(sizeId: String, promise: Promise) {
        try {
            val cfg = CHAT_VARIANTS[sizeId]
            if (cfg == null) {
                promise.reject("INVALID_SIZE", "Unknown model size: $sizeId")
                return
            }
            val file = File(reactApplicationContext.filesDir, cfg.modelFilename)
            promise.resolve(if (file.exists()) file.absolutePath else null)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message, e)
        }
    }

    /**
     * Returns download/install status for all 3 model variants.
     * Result: { acnoryx_standard: boolean, acnoryx_fast: boolean, acnoryx_max: boolean }
     */
    @ReactMethod
    fun getChatVariantStatuses(promise: Promise) {
        try {
            val filesDir = reactApplicationContext.filesDir
            val result = Arguments.createMap()
            CHAT_VARIANTS.forEach { (sizeId, cfg) ->
                result.putBoolean(sizeId, File(filesDir, cfg.modelFilename).exists())
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message, e)
        }
    }

    /**
     * Download (via PAD) and decrypt a non-default chat model variant into filesDir.
     *
     * In DEBUG: looks for debug_payload/{assetSubDir}/{payloadStem}-XX.bin files
     *           pushed via pushChatModelForDebug (or a variant-specific push task).
     *           If no encrypted debug payload is present, resolves null (non-fatal).
     *
     * In Release: fetches ml_chat_standard_pack or ml_chat_max_pack on-demand via PAD,
     *             emits AssetPackProgress during download,
     *             emits ChatVariantDownloadProgress during decrypt,
     *             resolves with absolute path when done.
     *
     * sizeId must be "acnoryx_standard" or "acnoryx_max".
     */
    @ReactMethod
    fun downloadAndPrepareChatVariant(sizeId: String, promise: Promise) {
        val cfg = CHAT_VARIANTS[sizeId]
        if (cfg == null || sizeId == "acnoryx_fast") {
            promise.reject("INVALID_SIZE", "Use prepareChatModel() for the default model")
            return
        }
        val destFile = File(reactApplicationContext.filesDir, cfg.modelFilename)

        if (BuildConfig.DEBUG) {
            val debugEncFiles = getDebugEncryptedPartFiles(cfg.assetSubDir, cfg.payloadStem)
            if (debugEncFiles.isNotEmpty()) {
                ioExecutor.execute {
                    try {
                        Log.i(TAG, "Decrypting debug variant $sizeId from ${debugEncFiles.size} part(s)")
                        ModelSecurity.decryptEncryptedFilesToFile(
                            context = reactApplicationContext,
                            encFiles = debugEncFiles,
                            destFile = destFile,
                            compression = MODEL_COMPRESSION,
                        ) { progress ->
                            val params = Arguments.createMap()
                            params.putString("sizeId", sizeId)
                            params.putString("phase", "decrypt")
                            params.putDouble("progress", progress.toDouble())
                            sendEvent("ChatVariantDownloadProgress", params)
                        }
                        promise.resolve(destFile.absolutePath)
                    } catch (t: Throwable) {
                        Log.e(TAG, "Debug variant decrypt failed: $sizeId", t)
                        promise.reject("DECRYPT_ERROR", t.message, t)
                    }
                }
                return
            }
            // No debug payload for this variant — not available in debug
            promise.resolve(if (destFile.exists()) destFile.absolutePath else null)
            return
        }

        // Release: PAD on-demand fetch then decrypt
        val manager = getManager()
        val packName = cfg.packName

        if (manager.getPackLocation(packName) != null) {
            // Pack already on-device, just decrypt
            decryptChatVariantFile(cfg, destFile, sizeId, promise)
            return
        }

        // Fetch the on-demand pack
        var resolved = false

        fun rejectOnce(code: String, msg: String, t: Throwable? = null) {
            if (resolved) return
            resolved = true
            unregisterActiveListener(manager)
            if (t != null) promise.reject(code, msg, t) else promise.reject(code, msg)
        }

        fun onPackReady() {
            if (resolved) return
            resolved = true
            unregisterActiveListener(manager)
            decryptChatVariantFile(cfg, destFile, sizeId, promise)
        }

        val listener = AssetPackStateUpdateListener { state ->
            if (state.name() != packName || resolved) return@AssetPackStateUpdateListener
            emitAssetPackProgress(state)
            when (state.status()) {
                AssetPackStatus.COMPLETED -> onPackReady()
                AssetPackStatus.FAILED -> rejectOnce("FETCH_FAILED", "Asset pack $packName failed")
                AssetPackStatus.CANCELED -> rejectOnce("FETCH_CANCELED", "Download was canceled")
                AssetPackStatus.WAITING_FOR_WIFI -> rejectOnce("WAITING_FOR_WIFI", "Waiting for Wi-Fi")
                AssetPackStatus.REQUIRES_USER_CONFIRMATION ->
                    rejectOnce("REQUIRES_USER_CONFIRMATION", "User confirmation required")
                else -> {}
            }
        }

        unregisterActiveListener(manager)
        activeListener = listener
        manager.registerListener(listener)

        manager.fetch(listOf(packName))
            .addOnSuccessListener { fetchedStates ->
                fetchedStates.packStates()[packName]?.let { state ->
                    emitAssetPackProgress(state)
                    if (state.status() == AssetPackStatus.COMPLETED) onPackReady()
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
                rejectOnce(code, e.message ?: "Failed to download model pack", e)
            }
    }

    /** Decrypt an already-downloaded variant pack into filesDir. */
    private fun decryptChatVariantFile(
        cfg: ChatVariantConfig,
        destFile: File,
        sizeId: String,
        promise: Promise
    ) {
        ioExecutor.execute {
            try {
                val basePath = getManager().getPackLocation(cfg.packName)?.assetsPath()
                val assetDir = if (basePath != null) File("$basePath/${cfg.assetSubDir}") else null
                val encFiles = if (assetDir != null) {
                    getEncryptedPayloadFiles(assetDir, cfg.payloadStem)
                } else emptyList()

                if (encFiles.isEmpty()) {
                    promise.reject("NOT_READY", "Encrypted model not found in pack ${cfg.packName}")
                    return@execute
                }

                val newestEnc = encFiles.maxOf { it.lastModified() }
                if (destFile.exists() && destFile.lastModified() >= newestEnc) {
                    Log.d(TAG, "Variant $sizeId up-to-date: ${destFile.absolutePath}")
                    promise.resolve(destFile.absolutePath)
                    return@execute
                }

                Log.i(TAG, "Decrypting variant $sizeId from ${encFiles.size} part(s)")
                ModelSecurity.decryptEncryptedFilesToFile(
                    context = reactApplicationContext,
                    encFiles = encFiles,
                    destFile = destFile,
                    compression = MODEL_COMPRESSION,
                ) { progress ->
                    val params = Arguments.createMap()
                    params.putString("sizeId", sizeId)
                    params.putString("phase", "decrypt")
                    params.putDouble("progress", progress.toDouble())
                    sendEvent("ChatVariantDownloadProgress", params)
                }

                Log.i(TAG, "Variant $sizeId ready: ${destFile.absolutePath}")
                promise.resolve(destFile.absolutePath)
            } catch (t: Throwable) {
                Log.e(TAG, "decryptChatVariantFile failed: $sizeId", t)
                promise.reject("DECRYPT_ERROR", t.message, t)
            }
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
    * Re-decrypts automatically when the pack ships a newer `.bin` payload.
     *
     * Emits "ChatModelDecryptProgress" events with `{ progress: 0.0–1.0 }`.
     */
    @ReactMethod
    fun prepareChatModel(promise: Promise) {
        val chatFile = File(reactApplicationContext.filesDir, CHAT_MODEL_FILENAME)

        if (BuildConfig.DEBUG) {
            val debugEncFiles = getDebugEncryptedPartFiles("chat-fast", CHAT_PAYLOAD_STEM)
            if (debugEncFiles.isNotEmpty()) {
                ioExecutor.execute {
                    try {
                        Log.i(TAG, "Decrypting debug chat model from ${debugEncFiles.size} part(s) -> ${chatFile.absolutePath}")
                        ModelSecurity.decryptEncryptedFilesToFile(
                            context = reactApplicationContext,
                            encFiles = debugEncFiles,
                            destFile = chatFile,
                            compression = MODEL_COMPRESSION,
                        ) { progress ->
                            val params = Arguments.createMap()
                            params.putDouble("progress", progress.toDouble())
                            sendEvent("ChatModelDecryptProgress", params)
                        }
                        promise.resolve(chatFile.absolutePath)
                    } catch (t: Throwable) {
                        Log.e(TAG, "Debug encrypted chat prepare failed", t)
                        promise.reject("DECRYPT_ERROR", t.message, t)
                    }
                }
                return
            }

            promise.resolve(if (chatFile.exists()) chatFile.absolutePath else null)
            return
        }

        // Release: decrypt the short-named chunk payload from PAD pack into filesDir.
        ioExecutor.execute {
            try {
                val basePath = getManager().getPackLocation(CHAT_PACK)?.assetsPath()
                val chatDir = if (basePath != null) File("$basePath/chat-fast") else null
                val encFiles = if (chatDir != null) {
                    getEncryptedPayloadFiles(chatDir, CHAT_PAYLOAD_STEM)
                } else {
                    emptyList()
                }

                if (encFiles.isEmpty()) {
                    promise.reject("NOT_READY", "PAD chat pack not available or .bin file missing")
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
                    compression = MODEL_COMPRESSION,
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
            val debugModels = listOf(
                Triple("scan/detection", SCAN_DET_PAYLOAD_STEM, File(reactApplicationContext.filesDir, DET_FILENAME)),
                Triple("scan/classification", SCAN_CLS_PAYLOAD_STEM, File(reactApplicationContext.filesDir, CLS_FILENAME)),
            )
            val hasDebugPayload = debugModels.all { (relativeDir, payloadStem, _) ->
                getDebugEncryptedPartFiles(relativeDir, payloadStem).isNotEmpty()
            }

            if (!hasDebugPayload) {
                promise.resolve(true)
                return
            }

            ioExecutor.execute {
                try {
                    debugModels.forEachIndexed { idx, (relativeDir, payloadStem, destFile) ->
                        val encFiles = getDebugEncryptedPartFiles(relativeDir, payloadStem)
                        val destName = destFile.name
                        if (encFiles.isEmpty()) {
                            throw IllegalStateException("Encrypted debug scan model part(s) missing for $destName")
                        }

                        Log.i(TAG, "Decrypting debug scan model from ${encFiles.size} part(s): $destName")
                        ModelSecurity.decryptEncryptedFilesToFile(
                            context = reactApplicationContext,
                            encFiles = encFiles,
                            destFile = destFile,
                            compression = MODEL_COMPRESSION,
                        ) { progress ->
                            val params = Arguments.createMap()
                            val overall = (idx.toFloat() + progress) / debugModels.size
                            params.putDouble("progress", overall.toDouble())
                            params.putDouble("overallProgress", overall.toDouble())
                            params.putDouble("fileProgress", progress.toDouble())
                            params.putString("file", destName)
                            sendEvent("ScanModelDecryptProgress", params)
                        }
                    }

                    promise.resolve(true)
                } catch (e: Exception) {
                    Log.e(TAG, "prepareScanModels failed", e)
                    promise.reject("DECRYPT_ERROR", e.message, e)
                }
            }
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
                    val payloadStem = when (destName) {
                        DET_FILENAME -> SCAN_DET_PAYLOAD_STEM
                        CLS_FILENAME -> SCAN_CLS_PAYLOAD_STEM
                        else -> destName
                    }
                    val encFiles = getEncryptedPayloadFiles(File("$base/$assetSubdir"), payloadStem)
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
                            compression = MODEL_COMPRESSION,
                        ) { progress ->
                            val params = Arguments.createMap()
                            // Overall progress: blend between the two files
                            val overall = (idx.toFloat() + progress) / models.size
                            params.putDouble("progress", overall.toDouble())
                            params.putDouble("overallProgress", overall.toDouble())
                            params.putDouble("fileProgress", progress.toDouble())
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
