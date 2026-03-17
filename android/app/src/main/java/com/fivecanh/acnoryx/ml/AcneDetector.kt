package com.fivecanh.acnoryx.ml

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.util.Log
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import java.nio.FloatBuffer

data class Detection(
    val x: Int,
    val y: Int,
    val w: Int,
    val h: Int,
    val confidence: Float,
)

class AcneDetector {

    private val ortEnv: OrtEnvironment = OrtEnvironment.getEnvironment()
    private val session: OrtSession
    private val inputName: String

    companion object {
        private const val TAG = "AcneDetector"
        private const val INPUT_SIZE = 896
        // Default thresholds — overridden per-call via detect(bitmap, confThreshold, iouThreshold)
        const val DEFAULT_CONF_THRESHOLD = 0.18f
        const val DEFAULT_IOU_THRESHOLD = 0.43f
        private const val LETTERBOX_FILL = 114
    }

    /** Load from raw bytes (debug / legacy). */
    constructor(modelBytes: ByteArray) {
        session = ortEnv.createSession(modelBytes)
        inputName = session.inputNames.first()
    }

    /** Load from file path (release — avoids holding full model in Java heap). */
    constructor(modelFile: java.io.File) {
        session = ortEnv.createSession(modelFile.absolutePath)
        inputName = session.inputNames.first()
    }

    fun detect(
        bitmap: Bitmap,
        confThreshold: Float = DEFAULT_CONF_THRESHOLD,
        iouThreshold: Float = DEFAULT_IOU_THRESHOLD,
    ): List<Detection> {
        val origW = bitmap.width
        val origH = bitmap.height

        // Letterbox preprocessing
        val scale = minOf(INPUT_SIZE.toFloat() / origW, INPUT_SIZE.toFloat() / origH)
        val newW = (origW * scale).toInt()
        val newH = (origH * scale).toInt()
        val padW = (INPUT_SIZE - newW) / 2
        val padH = (INPUT_SIZE - newH) / 2

        val resized = Bitmap.createScaledBitmap(bitmap, newW, newH, true)
        val letterboxed = Bitmap.createBitmap(INPUT_SIZE, INPUT_SIZE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(letterboxed)
        val fillColor = Color.rgb(LETTERBOX_FILL, LETTERBOX_FILL, LETTERBOX_FILL)
        canvas.drawColor(fillColor)
        canvas.drawBitmap(resized, padW.toFloat(), padH.toFloat(), null)
        resized.recycle()

        // Convert to CHW float tensor [1, 3, 896, 896], normalized [0, 1]
        val pixels = IntArray(INPUT_SIZE * INPUT_SIZE)
        letterboxed.getPixels(pixels, 0, INPUT_SIZE, 0, 0, INPUT_SIZE, INPUT_SIZE)
        letterboxed.recycle()

        val buffer = FloatBuffer.allocate(3 * INPUT_SIZE * INPUT_SIZE)
        val channelSize = INPUT_SIZE * INPUT_SIZE
        for (i in pixels.indices) {
            val px = pixels[i]
            buffer.put(i, Color.red(px) / 255f)                       // R channel
            buffer.put(channelSize + i, Color.green(px) / 255f)       // G channel
            buffer.put(2 * channelSize + i, Color.blue(px) / 255f)    // B channel
        }

        val shape = longArrayOf(1, 3, INPUT_SIZE.toLong(), INPUT_SIZE.toLong())
        val inputTensor = OnnxTensor.createTensor(ortEnv, buffer, shape)
        val output = session.run(mapOf(inputName to inputTensor))
        inputTensor.close()

        // Log output info for debugging
        val outputInfo = output[0]
        Log.d(TAG, "Output type: ${outputInfo.info}, value class: ${outputInfo.value?.javaClass?.name}")

        val rawOutput = (output[0].value as Array<*>)[0] as Array<FloatArray>
        output.close()

        val dim0 = rawOutput.size
        val dim1 = rawOutput[0].size
        Log.d(TAG, "Output shape: [$dim0, $dim1]")
        val predictions: Array<FloatArray> = if (dim0 < dim1) {
            // Shape [5, 16464] -> transpose to [16464, 5]
            Array(dim1) { j -> FloatArray(dim0) { i -> rawOutput[i][j] } }
        } else {
            rawOutput
        }

        // Parse predictions: [cx, cy, w, h, score]
        val detections = mutableListOf<Detection>()
        for (pred in predictions) {
            val score = pred[4]
            if (score < confThreshold) continue

            val cx = pred[0]
            val cy = pred[1]
            val bw = pred[2]
            val bh = pred[3]

            // Convert from letterboxed coords to original image coords
            val x1 = ((cx - bw / 2) - padW) / scale
            val y1 = ((cy - bh / 2) - padH) / scale
            val x2 = ((cx + bw / 2) - padW) / scale
            val y2 = ((cy + bh / 2) - padH) / scale

            val fx = x1.coerceIn(0f, origW.toFloat()).toInt()
            val fy = y1.coerceIn(0f, origH.toFloat()).toInt()
            val fw = (x2 - x1).coerceIn(0f, (origW - fx).toFloat()).toInt()
            val fh = (y2 - y1).coerceIn(0f, (origH - fy).toFloat()).toInt()

            if (fw > 0 && fh > 0) {
                detections.add(Detection(fx, fy, fw, fh, score))
            }
        }

        return nms(detections, iouThreshold)
    }

    private fun nms(boxes: List<Detection>, iouThreshold: Float): List<Detection> {
        val sorted = boxes.sortedByDescending { it.confidence }
        val selected = mutableListOf<Detection>()
        val suppressed = BooleanArray(sorted.size)

        for (i in sorted.indices) {
            if (suppressed[i]) continue
            selected.add(sorted[i])
            for (j in i + 1 until sorted.size) {
                if (suppressed[j]) continue
                if (computeIoU(sorted[i], sorted[j]) > iouThreshold) {
                    suppressed[j] = true
                }
            }
        }
        return selected
    }

    private fun computeIoU(a: Detection, b: Detection): Float {
        val x1 = maxOf(a.x, b.x)
        val y1 = maxOf(a.y, b.y)
        val x2 = minOf(a.x + a.w, b.x + b.w)
        val y2 = minOf(a.y + a.h, b.y + b.h)
        val intersection = maxOf(0, x2 - x1).toFloat() * maxOf(0, y2 - y1).toFloat()
        val areaA = a.w.toFloat() * a.h.toFloat()
        val areaB = b.w.toFloat() * b.h.toFloat()
        val union = areaA + areaB - intersection
        return if (union > 0f) intersection / union else 0f
    }
}
