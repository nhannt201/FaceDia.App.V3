package com.fivecanh.acnoryx.ml

import android.graphics.Bitmap
import android.graphics.Color
import org.tensorflow.lite.Interpreter
import java.nio.ByteBuffer
import java.nio.ByteOrder

data class ClassificationItem(
    val type: String,
    val percent: Float,
)

class AcneClassifier {

    private val interpreter: Interpreter

    companion object {
        private const val INPUT_SIZE = 128
        private const val NUM_CLASSES = 9
        private const val MIN_SCORE = 0.05f
        private const val EXCLUDED_INDEX = 8 // N_LoChanLong

        // Caffe-style ImageNet mean subtraction (RGB order, 0-255 scale)
        private const val MEAN_R = 103.939f
        private const val MEAN_G = 116.779f
        private const val MEAN_B = 123.68f

        val CLASS_NAMES = arrayOf(
            "blackhead",   // 0: MunCam_MunBaNhon
            "whitehead",   // 1: MunDauDen -> renamed to match app types
            "papule",      // 2: MunDauTrang
            "pustule",     // 3: MunDinhRau_DauDinh
            "nodule",      // 4: MunMu
            "cyst",        // 5: MunNotNang_MunBoc
            "darkSpot",    // 6: MunThit
            "milia",       // 7: MunTrungCa
            "pore",        // 8: N_LoChanLong (excluded)
        )
    }

    /** Load from raw bytes (debug / legacy). */
    constructor(modelBytes: ByteArray) {
        val byteBuffer = ByteBuffer.allocateDirect(modelBytes.size)
        byteBuffer.order(ByteOrder.nativeOrder())
        byteBuffer.put(modelBytes)
        byteBuffer.rewind()
        interpreter = Interpreter(byteBuffer)
    }

    /** Load from file path (release — memory-mapped, avoids large heap allocation). */
    constructor(modelFile: java.io.File) {
        interpreter = Interpreter(modelFile)
    }

    fun classify(bitmap: Bitmap): List<ClassificationItem> {
        val resized = Bitmap.createScaledBitmap(bitmap, INPUT_SIZE, INPUT_SIZE, true)

        // Preprocess: Caffe-style mean subtraction [1, 128, 128, 3] HWC format
        val inputBuffer = ByteBuffer.allocateDirect(4 * INPUT_SIZE * INPUT_SIZE * 3)
        inputBuffer.order(ByteOrder.nativeOrder())

        val pixels = IntArray(INPUT_SIZE * INPUT_SIZE)
        resized.getPixels(pixels, 0, INPUT_SIZE, 0, 0, INPUT_SIZE, INPUT_SIZE)
        resized.recycle()

        for (px in pixels) {
            inputBuffer.putFloat(Color.red(px) - MEAN_R)
            inputBuffer.putFloat(Color.green(px) - MEAN_G)
            inputBuffer.putFloat(Color.blue(px) - MEAN_B)
        }
        inputBuffer.rewind()

        // Run inference
        val output = Array(1) { FloatArray(NUM_CLASSES) }
        interpreter.run(inputBuffer, output)

        val scores = output[0]
        val results = mutableListOf<ClassificationItem>()
        for (i in scores.indices) {
            if (i == EXCLUDED_INDEX) continue // Skip pore class
            if (scores[i] < MIN_SCORE) continue
            results.add(ClassificationItem(CLASS_NAMES[i], scores[i] * 100f))
        }

        return results.sortedByDescending { it.percent }
    }
}
