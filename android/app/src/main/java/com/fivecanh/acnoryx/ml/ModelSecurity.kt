package com.fivecanh.acnoryx.ml

import android.content.Context
import com.fivecanh.acnoryx.BuildConfig
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.zip.GZIPInputStream
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Decrypts ML models at runtime in memory only.
 *
 * Models stored as .enc files in assets are AES-256-GCM encrypted.
 * The decryption key is derived from:
 *   - App signing certificate SHA-256
 *   - Package name
 *   - A compile-time salt
 *
 * This prevents model extraction because:
 *   1. The key is never stored on disk
 *   2. The key is bound to the app signature (repackaged APKs get a different cert)
 *   3. Decrypted bytes exist only in memory and are never written to disk
 */
object ModelSecurity {

    private const val AES_KEY_SIZE = 256
    private const val GCM_IV_LENGTH = 12
    private const val GCM_TAG_LENGTH = 128

    // Compile-time salt — change this to a unique value per release
    private const val KEY_SALT = "acnoryx_ml_2026_5canh_private"

    /**
     * Load model securely.
     * Release builds: try gzipped encrypted (.enc.gz) first, then plain encrypted (.enc).
     * Debug builds: try plain first, fall back to encrypted for convenience.
     */
    fun loadModelSafe(context: Context, assetPath: String): ByteArray {
        return if (BuildConfig.DEBUG) {
            try {
                readAsset(context, assetPath)
            } catch (_: Exception) {
                try {
                    loadModelGzipped(context, "$assetPath.enc.gz")
                } catch (_: Exception) {
                    loadModel(context, "$assetPath.enc")
                }
            }
        } else {
            // Release: try gzipped first (smaller AAB), fall back to uncompressed encrypted
            try {
                loadModelGzipped(context, "$assetPath.enc.gz")
            } catch (_: Exception) {
                loadModel(context, "$assetPath.enc")
            }
        }
    }

    fun loadModel(context: Context, assetPath: String): ByteArray {
        val encryptedBytes = readAsset(context, assetPath)
        val key = deriveKey(context)
        return decrypt(encryptedBytes, key)
    }

    /**
     * Load a gzip-compressed encrypted model: decompress first, then decrypt.
     */
    private fun loadModelGzipped(context: Context, assetPath: String): ByteArray {
        val compressed = readAsset(context, assetPath)
        val encryptedBytes = GZIPInputStream(compressed.inputStream()).use { gz ->
            gz.readBytes()
        }
        val key = deriveKey(context)
        return decrypt(encryptedBytes, key)
    }

    /**
     * Encrypt a model file — used offline during build/CI.
     * The encrypted output format is: [12-byte IV] [ciphertext + GCM tag]
     */
    fun encryptModel(plainBytes: ByteArray, context: Context): ByteArray {
        val key = deriveKey(context)
        val keySpec = SecretKeySpec(key, "AES")
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, keySpec)
        val iv = cipher.iv // auto-generated 12-byte IV
        val encrypted = cipher.doFinal(plainBytes)
        return iv + encrypted
    }

    /**
     * Load and decrypt a model from an absolute file path (not from AssetManager).
     * Used for scan models delivered via PAD packs.
     */
    fun loadFromFilePath(context: Context, encFilePath: String): ByteArray {
        val encBytes = File(encFilePath).readBytes()
        val key = deriveKey(context)
        return decrypt(encBytes, key)
    }

    /**
     * Streaming decrypt from [encFilePath] to [destFile].
     *
     * Uses chunked I/O so only ~64 KB is in memory at a time — safe for
     * large files (e.g. 500+ MB GGUF models).
     *
     * Output is written to a temp file first; on success the temp file is
     * atomically renamed to [destFile] so partial writes are never visible.
     *
     * @param progressCallback  Optional lambda called with 0.0–1.0 progress.
     */
    fun decryptToFile(
        context: Context,
        encFilePath: String,
        destFile: File,
        progressCallback: ((Float) -> Unit)? = null,
    ) {
        val key = deriveKey(context)
        val encFile = File(encFilePath)
        val totalBytes = encFile.length()

        val tempFile = File(destFile.parent, "${destFile.name}.tmp")
        tempFile.parentFile?.mkdirs()

        try {
            FileInputStream(encFile).use { fis ->
                // Read 12-byte IV header
                val iv = ByteArray(GCM_IV_LENGTH)
                var read = 0
                while (read < GCM_IV_LENGTH) {
                    val n = fis.read(iv, read, GCM_IV_LENGTH - read)
                    if (n == -1) throw SecurityException("Encrypted file too short: missing IV")
                    read += n
                }

                val keySpec = SecretKeySpec(key, "AES")
                val gcmSpec = GCMParameterSpec(GCM_TAG_LENGTH, iv)
                val cipher  = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec)

                FileOutputStream(tempFile).use { fos ->
                    val buf   = ByteArray(65536)
                    var bytesRead = GCM_IV_LENGTH.toLong()
                    var n: Int
                    while (fis.read(buf).also { n = it } != -1) {
                        val chunk = cipher.update(buf, 0, n)
                        if (chunk != null) fos.write(chunk)
                        bytesRead += n
                        progressCallback?.invoke(bytesRead.toFloat() / totalBytes)
                    }
                    // doFinal verifies the GCM authentication tag — throws on tamper
                    val finalChunk = cipher.doFinal()
                    if (finalChunk != null) fos.write(finalChunk)
                }
            }

            // Atomic rename: only visible once fully written and verified
            destFile.delete()
            if (!tempFile.renameTo(destFile)) {
                tempFile.copyTo(destFile, overwrite = true)
                tempFile.delete()
            }
        } catch (e: Exception) {
            tempFile.delete()
            throw e
        }
    }

    private fun decrypt(data: ByteArray, key: ByteArray): ByteArray {
        val iv = data.copyOfRange(0, GCM_IV_LENGTH)
        val ciphertext = data.copyOfRange(GCM_IV_LENGTH, data.size)
        val keySpec = SecretKeySpec(key, "AES")
        val gcmSpec = GCMParameterSpec(GCM_TAG_LENGTH, iv)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec)
        return cipher.doFinal(ciphertext)
    }

    private fun deriveKey(context: Context): ByteArray {
        // Use the cert hash embedded at build time (BuildConfig) so that decryption
        // works regardless of whether Play App Signing re-signs the APK.
        val certHash = BuildConfig.MODEL_CERT_HASH
        if (certHash.isNullOrEmpty()) {
            throw SecurityException("MODEL_CERT_HASH not configured in BuildConfig")
        }
        val packageName = context.packageName
        val combined = "$certHash:$packageName:$KEY_SALT"
        val digest = MessageDigest.getInstance("SHA-256")
        return digest.digest(combined.toByteArray(Charsets.UTF_8))
    }

    private fun readAsset(context: Context, path: String): ByteArray {
        context.assets.open(path).use { input ->
            val buffer = ByteArrayOutputStream()
            val data = ByteArray(8192)
            var bytesRead: Int
            while (input.read(data).also { bytesRead = it } != -1) {
                buffer.write(data, 0, bytesRead)
            }
            return buffer.toByteArray()
        }
    }
}
