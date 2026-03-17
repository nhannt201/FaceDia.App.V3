package com.fivecanh.acnoryx.ml

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Log
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.fivecanh.acnoryx.BuildConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

class AcneModelModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()
    private var detector: AcneDetector? = null
    private var classifier: AcneClassifier? = null
    private var isLoaded = false

    companion object {
        private const val TAG = "AcneModelModule"
        private const val DET_FILENAME = "model.onnx"
        private const val CLS_FILENAME = "model.tflite"
    }

    override fun getName(): String = "AcneModelModule"

    @ReactMethod
    fun loadModels(promise: Promise) {
        executor.execute {
            try {
                val context = reactApplicationContext
                val detFile = File(context.filesDir, DET_FILENAME)
                val clsFile = File(context.filesDir, CLS_FILENAME)

                if (!BuildConfig.DEBUG || (detFile.exists() && clsFile.exists())) {
                    // Release: load from decrypted files in filesDir
                    // (prepareScanModels must be called first from JS side)

                    if (!detFile.exists() || !clsFile.exists()) {
                        throw IllegalStateException(
                            "Scan models not found in filesDir. " +
                            "Call AssetPackModule.prepareScanModels() first."
                        )
                    }

                    detector = AcneDetector(detFile)
                    classifier = AcneClassifier(clsFile)
                } else {
                    // Debug: load from app assets (plain files copied by copyDebugScanModels Gradle task)
                    val detectionBytes = ModelSecurity.loadModelSafe(context, "models/detection/model.onnx")
                    val classificationBytes = ModelSecurity.loadModelSafe(context, "models/classification/model.tflite")
                    detector = AcneDetector(detectionBytes)
                    classifier = AcneClassifier(classificationBytes)
                }

                isLoaded = true
                promise.resolve(true)
            } catch (e: Throwable) {
                Log.e(TAG, "loadModels failed", e)
                isLoaded = false
                promise.reject("MODEL_LOAD_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun runInference(imageUri: String, confThreshold: Double, iouThreshold: Double, promise: Promise) {
        executor.execute {
            try {
                if (!isLoaded || detector == null || classifier == null) {
                    promise.reject("NOT_LOADED", "Models not loaded. Call loadModels first.")
                    return@execute
                }

                val bitmap = loadBitmap(imageUri)
                    ?: throw IllegalArgumentException("Cannot load image from: $imageUri")

                Log.d("AcneModelModule", "Bitmap loaded: ${bitmap.width}x${bitmap.height}, conf=$confThreshold, iou=$iouThreshold")

                // Stage 1: YOLO detection with user-configured thresholds
                val detections = detector!!.detect(
                    bitmap,
                    confThreshold = confThreshold.toFloat(),
                    iouThreshold = iouThreshold.toFloat(),
                )
                Log.d("AcneModelModule", "Detections: ${detections.size}")

                // Stage 2: Classification for each detected region
                val details = JSONArray()
                for (det in detections) {
                    val cropX = det.x.coerceIn(0, bitmap.width - 1)
                    val cropY = det.y.coerceIn(0, bitmap.height - 1)
                    val cropW = det.w.coerceIn(1, bitmap.width - cropX)
                    val cropH = det.h.coerceIn(1, bitmap.height - cropY)

                    if (cropW < 20 || cropH < 20) continue

                    val crop = Bitmap.createBitmap(bitmap, cropX, cropY, cropW, cropH)
                    val classifications = classifier!!.classify(crop)
                    crop.recycle()

                    val boxJson = JSONObject().apply {
                        put("x", cropX)
                        put("y", cropY)
                        put("w", cropW)
                        put("h", cropH)
                        put("conf", det.confidence)
                    }

                    val clsArray = JSONArray()
                    for (cls in classifications) {
                        clsArray.put(JSONObject().apply {
                            put("type", cls.type)
                            put("percent", cls.percent)
                        })
                    }

                    details.put(JSONObject().apply {
                        put("box", boxJson)
                        put("classifications", clsArray)
                    })
                }

                val result = JSONObject().apply {
                    put("details", details)
                }

                promise.resolve(result.toString())
            } catch (e: Exception) {
                promise.reject("INFERENCE_ERROR", e.message, e)
            }
        }
    }

    private fun loadBitmap(uriString: String): Bitmap? {
        return try {
            val context = reactApplicationContext
            when {
                uriString.startsWith("content://") || uriString.startsWith("file://") -> {
                    val uri = Uri.parse(uriString)
                    context.contentResolver.openInputStream(uri)?.use { stream ->
                        BitmapFactory.decodeStream(stream)
                    }
                }
                uriString.startsWith("/") -> {
                    BitmapFactory.decodeFile(uriString)
                }
                else -> {
                    val file = File(uriString)
                    if (file.exists()) BitmapFactory.decodeFile(file.absolutePath) else null
                }
            }
        } catch (_: Exception) {
            null
        }
    }
}
