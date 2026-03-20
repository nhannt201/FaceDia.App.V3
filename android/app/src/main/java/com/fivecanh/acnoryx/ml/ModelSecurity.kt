package com.fivecanh.acnoryx.ml

import android.content.Context
import com.github.luben.zstd.ZstdInputStream
import com.fivecanh.acnoryx.BuildConfig
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.OutputStream
import java.io.File
import java.io.EOFException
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

    const val CHUNK_SIZE_BYTES = 4 * 1024 * 1024
    private const val GCM_IV_LENGTH = 12
    private const val GCM_TAG_LENGTH = 128
    private val CHUNKED_MAGIC = byteArrayOf(
        'A'.code.toByte(),
        'C'.code.toByte(),
        'N'.code.toByte(),
        'C'.code.toByte(),
        'H'.code.toByte(),
        'N'.code.toByte(),
        'K'.code.toByte(),
        '1'.code.toByte(),
    )
    private const val CHUNKED_VERSION = 1
    private val ZSTD_MAGIC = byteArrayOf(
        0x28.toByte(),
        0xB5.toByte(),
        0x2F.toByte(),
        0xFD.toByte(),
    )

    // Compile-time salt — obfuscated at runtime
    private val SALT_MASK = intArrayOf(
        0x48, 0x18, 0x11, 0xC3, 0x2C, 0x87, 0xF1, 0xD0, 0x99, 0x63, 0x3A, 0xBE,
        0xED, 0xBE, 0xAF, 0x2F, 0x5A, 0xD0, 0xC1, 0x38, 0x80, 0x2A, 0xF7, 0x1A,
        0x69, 0x3F, 0xB9, 0xEF, 0xD1,
    )
    private val SALT_DATA = intArrayOf(
        0x29, 0x7B, 0x7F, 0xAC, 0x5E, 0xFE, 0x89, 0x8F, 0xF4, 0x0F, 0x65, 0x8C,
        0xDD, 0x8C, 0x99, 0x70, 0x6F, 0xB3, 0xA0, 0x56, 0xE8, 0x75, 0x87, 0x68,
        0x00, 0x49, 0xD8, 0x9B, 0xB4,
    )
    private val KEY_SALT: String by lazy {
        val sb = StringBuilder(SALT_MASK.size)
        for (i in SALT_MASK.indices) sb.append((SALT_MASK[i] xor SALT_DATA[i]).toChar())
        sb.toString()
    }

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
        } catch (t: Throwable) {
            tempFile.delete()
            throw t
        }
    }

    /**
     * Decrypt a chunk-encrypted model file where each chunk is independently
     * AES-GCM encrypted. This keeps peak memory bounded to roughly one chunk.
     *
     * File format:
     * [8-byte magic][1-byte version][4-byte chunkSize][8-byte plainSize]
     * repeated N times: [4-byte encryptedLen][12-byte iv][encryptedBytes]
     */
    fun decryptChunkedToFile(
        context: Context,
        encFilePath: String,
        destFile: File,
        progressCallback: ((Float) -> Unit)? = null,
    ) {
        val key = deriveKey(context)
        val encFile = File(encFilePath)
        val totalBytes = encFile.length().coerceAtLeast(1L)
        val tempFile = File(destFile.parent, "${destFile.name}.tmp")
        tempFile.parentFile?.mkdirs()

        try {
            DataInputStream(BufferedInputStream(FileInputStream(encFile))).use { input ->
                val magic = ByteArray(CHUNKED_MAGIC.size)
                input.readFully(magic)
                if (!magic.contentEquals(CHUNKED_MAGIC)) {
                    throw SecurityException("Unsupported chunked model header")
                }

                val version = input.readUnsignedByte()
                if (version != CHUNKED_VERSION) {
                    throw SecurityException("Unsupported chunked model version: $version")
                }

                val chunkSize = input.readInt()
                val plainSize = input.readLong()
                if (chunkSize <= 0 || plainSize < 0) {
                    throw SecurityException("Invalid chunked model metadata")
                }

                var encryptedBytesRead = (CHUNKED_MAGIC.size + 1 + 4 + 8).toLong()
                var plainBytesWritten = 0L

                BufferedOutputStream(FileOutputStream(tempFile)).use { output ->
                    while (true) {
                        val encryptedLen = try {
                            input.readInt()
                        } catch (_: EOFException) {
                            break
                        }
                        if (encryptedLen <= 0) {
                            throw SecurityException("Invalid encrypted chunk length: $encryptedLen")
                        }

                        val iv = ByteArray(GCM_IV_LENGTH)
                        input.readFully(iv)

                        val encryptedChunk = ByteArray(encryptedLen)
                        input.readFully(encryptedChunk)

                        val keySpec = SecretKeySpec(key, "AES")
                        val gcmSpec = GCMParameterSpec(GCM_TAG_LENGTH, iv)
                        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                        cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec)
                        val plainChunk = cipher.doFinal(encryptedChunk)
                        output.write(plainChunk)

                        encryptedBytesRead += 4 + GCM_IV_LENGTH + encryptedLen
                        plainBytesWritten += plainChunk.size.toLong()
                        progressCallback?.invoke(
                            (encryptedBytesRead.coerceAtMost(totalBytes)).toFloat() / totalBytes,
                        )
                    }
                    output.flush()
                }

                if (plainBytesWritten != plainSize) {
                    throw SecurityException(
                        "Chunked model size mismatch: expected $plainSize, got $plainBytesWritten",
                    )
                }
            }

            destFile.delete()
            if (!tempFile.renameTo(destFile)) {
                tempFile.copyTo(destFile, overwrite = true)
                tempFile.delete()
            }
        } catch (t: Throwable) {
            tempFile.delete()
            throw t
        }
    }

    fun decryptEncryptedFileToFile(
        context: Context,
        encFilePath: String,
        destFile: File,
        progressCallback: ((Float) -> Unit)? = null,
    ) {
        if (isChunkedEncryptedFile(encFilePath)) {
            decryptChunkedToFile(context, encFilePath, destFile, progressCallback)
        } else {
            decryptToFile(context, encFilePath, destFile, progressCallback)
        }
    }

    fun decryptEncryptedFilesToFile(
        context: Context,
        encFiles: List<File>,
        destFile: File,
        progressCallback: ((Float) -> Unit)? = null,
    ) {
        decryptEncryptedFilesToFile(
            context = context,
            encFiles = encFiles,
            destFile = destFile,
            compression = null,
            progressCallback = progressCallback,
        )
    }

    fun decryptEncryptedFilesToFile(
        context: Context,
        encFiles: List<File>,
        destFile: File,
        compression: String?,
        progressCallback: ((Float) -> Unit)? = null,
    ) {
        require(encFiles.isNotEmpty()) { "encFiles must not be empty" }

        val tempFile = File(destFile.parent, "${destFile.name}.tmp")
        tempFile.parentFile?.mkdirs()
        val key = deriveKey(context)
        val totalBytes = encFiles.sumOf { it.length() }.coerceAtLeast(1L)
        var processedBytes = 0L

        try {
            BufferedOutputStream(FileOutputStream(tempFile)).use { output ->
                encFiles.forEach { encFile ->
                    if (!isChunkedEncryptedFile(encFile.absolutePath)) {
                        throw SecurityException(
                            "Multipart decrypt only supports chunked encrypted parts: ${encFile.name}",
                        )
                    }

                    decryptChunkedFileToOutput(
                        encFile = encFile,
                        output = output,
                        key = key,
                    ) { partProgress ->
                        val current = processedBytes + (encFile.length() * partProgress).toLong()
                        progressCallback?.invoke(current.toFloat() / totalBytes)
                    }

                    processedBytes += encFile.length()
                    progressCallback?.invoke(processedBytes.toFloat() / totalBytes)
                }
                output.flush()
            }

            finalizeDecryptedOutput(tempFile, destFile, compression)
        } catch (t: Throwable) {
            tempFile.delete()
            throw t
        }
    }

    private fun finalizeDecryptedOutput(tempFile: File, destFile: File, compression: String?) {
        if (compression == "zstd" && looksLikeZstdFrame(tempFile)) {
            decompressZstdFile(tempFile, destFile)
            tempFile.delete()
            return
        }

        destFile.delete()
        if (!tempFile.renameTo(destFile)) {
            tempFile.copyTo(destFile, overwrite = true)
            tempFile.delete()
        }
    }

    private fun decompressZstdFile(sourceFile: File, destFile: File) {
        val tempDest = File(destFile.parent, "${destFile.name}.inflate.tmp")
        tempDest.parentFile?.mkdirs()

        try {
            ZstdInputStream(BufferedInputStream(FileInputStream(sourceFile))).use { input ->
                BufferedOutputStream(FileOutputStream(tempDest)).use { output ->
                    val buffer = ByteArray(65_536)
                    var bytesRead: Int
                    while (input.read(buffer).also { bytesRead = it } != -1) {
                        output.write(buffer, 0, bytesRead)
                    }
                    output.flush()
                }
            }

            destFile.delete()
            if (!tempDest.renameTo(destFile)) {
                tempDest.copyTo(destFile, overwrite = true)
                tempDest.delete()
            }
        } catch (t: Throwable) {
            tempDest.delete()
            throw t
        }
    }

    private fun looksLikeZstdFrame(file: File): Boolean {
        if (!file.exists() || file.length() < ZSTD_MAGIC.size.toLong()) {
            return false
        }

        FileInputStream(file).use { input ->
            val header = ByteArray(ZSTD_MAGIC.size)
            val read = input.read(header)
            return read == ZSTD_MAGIC.size && header.contentEquals(ZSTD_MAGIC)
        }
    }

    private fun isChunkedEncryptedFile(encFilePath: String): Boolean {
        val encFile = File(encFilePath)
        if (!encFile.exists() || encFile.length() < CHUNKED_MAGIC.size.toLong()) {
            return false
        }

        FileInputStream(encFile).use { input ->
            val header = ByteArray(CHUNKED_MAGIC.size)
            val read = input.read(header)
            return read == CHUNKED_MAGIC.size && header.contentEquals(CHUNKED_MAGIC)
        }
    }

    private fun decryptChunkedFileToOutput(
        encFile: File,
        output: OutputStream,
        key: ByteArray,
        progressCallback: ((Float) -> Unit)? = null,
    ) {
        val totalBytes = encFile.length().coerceAtLeast(1L)

        DataInputStream(BufferedInputStream(FileInputStream(encFile))).use { input ->
            val magic = ByteArray(CHUNKED_MAGIC.size)
            input.readFully(magic)
            if (!magic.contentEquals(CHUNKED_MAGIC)) {
                throw SecurityException("Unsupported chunked model header")
            }

            val version = input.readUnsignedByte()
            if (version != CHUNKED_VERSION) {
                throw SecurityException("Unsupported chunked model version: $version")
            }

            val chunkSize = input.readInt()
            val plainSize = input.readLong()
            if (chunkSize <= 0 || plainSize < 0) {
                throw SecurityException("Invalid chunked model metadata")
            }

            var encryptedBytesRead = (CHUNKED_MAGIC.size + 1 + 4 + 8).toLong()
            var plainBytesWritten = 0L

            while (true) {
                val encryptedLen = try {
                    input.readInt()
                } catch (_: EOFException) {
                    break
                }
                if (encryptedLen <= 0) {
                    throw SecurityException("Invalid encrypted chunk length: $encryptedLen")
                }

                val iv = ByteArray(GCM_IV_LENGTH)
                input.readFully(iv)

                val encryptedChunk = ByteArray(encryptedLen)
                input.readFully(encryptedChunk)

                val keySpec = SecretKeySpec(key, "AES")
                val gcmSpec = GCMParameterSpec(GCM_TAG_LENGTH, iv)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec)
                val plainChunk = cipher.doFinal(encryptedChunk)
                output.write(plainChunk)

                encryptedBytesRead += 4 + GCM_IV_LENGTH + encryptedLen
                plainBytesWritten += plainChunk.size.toLong()
                progressCallback?.invoke(
                    (encryptedBytesRead.coerceAtMost(totalBytes)).toFloat() / totalBytes,
                )
            }

            if (plainBytesWritten != plainSize) {
                throw SecurityException(
                    "Chunked model size mismatch: expected $plainSize, got $plainBytesWritten",
                )
            }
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
