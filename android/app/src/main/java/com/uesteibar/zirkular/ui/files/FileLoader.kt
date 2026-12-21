package com.uesteibar.zirkular.ui.files

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.Drawable
import android.os.Environment
import android.provider.MediaStore
import android.util.LruCache
import com.uesteibar.zirkular.api.Credentials
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.nio.ByteBuffer

private const val AUTHORIZATION = "Authorization"
private const val BEARER = "Bearer "
private const val CACHE_BYTES = 24 * 1024 * 1024
private const val DEFAULT_TYPE = "application/octet-stream"
private val OK = 200..299

/** The headers a file request carries: the device token, as for every other call. */
fun authHeaders(credentials: Credentials): Map<String, String> = mapOf(AUTHORIZATION to BEARER + credentials.token)

/** The full address of a server-relative file address. */
fun absolute(credentials: Credentials, href: String): String = credentials.server.trimEnd('/') + href

/** A fetched picture: decoded when it is still, kept as its file when it moves. */
sealed interface Picture {
    class Still(val bitmap: Bitmap) : Picture

    /**
     * A GIF or WebP with more than one frame. Each place that shows it decodes its own
     * [drawable], which decodes frames as it plays instead of holding them all.
     */
    class Animated(private val bytes: ByteArray) : Picture {
        val size: Int get() = bytes.size

        /** A new drawable of the picture, not started; null when it does not decode. */
        fun drawable(): Drawable? = decodeDrawable(bytes)
    }
}

/** A GIF or a WebP: the formats that may hold an animation. PNG and JPEG never go that way. */
internal fun mayMove(bytes: ByteArray): Boolean =
    bytes.has(0, "GIF8") || (bytes.has(0, "RIFF") && bytes.has(8, "WEBP"))

private fun ByteArray.has(at: Int, magic: String): Boolean =
    size >= at + magic.length && magic.indices.all { this[at + it] == magic[it].code.toByte() }

private fun decodeDrawable(bytes: ByteArray): Drawable? =
    runCatching { ImageDecoder.decodeDrawable(ImageDecoder.createSource(ByteBuffer.wrap(bytes))) }.getOrNull()

private fun decode(bytes: ByteArray): Picture? {
    if (mayMove(bytes) && decodeDrawable(bytes) is AnimatedImageDrawable) return Picture.Animated(bytes)
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.let(Picture::Still)
}

/**
 * Fetches files the server only serves to a signed-in device. Pictures are kept in a small memory
 * cache (a still one decoded, a moving one as its file); a download is written to the device's
 * Downloads folder.
 */
object FileLoader {
    private val client = OkHttpClient()
    private val pictures = object : LruCache<String, Picture>(CACHE_BYTES) {
        override fun sizeOf(key: String, value: Picture) = when (value) {
            is Picture.Still -> value.bitmap.byteCount
            is Picture.Animated -> value.size
        }
    }

    fun cached(href: String): Picture? = pictures.get(href)

    /** The picture at [href], or null when it cannot be fetched or decoded. */
    suspend fun picture(credentials: Credentials, href: String): Picture? {
        pictures.get(href)?.let { return it }
        val bytes = runCatching { bytes(credentials, href) }.getOrNull() ?: return null
        val picture = withContext(Dispatchers.Default) { decode(bytes) } ?: return null
        pictures.put(href, picture)
        return picture
    }

    private suspend fun bytes(credentials: Credentials, href: String): ByteArray = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(absolute(credentials, href)).header(AUTHORIZATION, BEARER + credentials.token).build()
        client.newCall(request).execute().use { response ->
            if (response.code !in OK) throw IOException("HTTP ${response.code}")
            response.body.bytes()
        }
    }

    /** Saves the file into Downloads. Returns whether it was written. */
    suspend fun download(context: Context, credentials: Credentials, href: String, name: String, type: String): Boolean {
        val bytes = runCatching { bytes(credentials, href) }.getOrNull() ?: return false
        return withContext(Dispatchers.IO) {
            val resolver = context.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, type.ifEmpty { DEFAULT_TYPE })
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            }
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return@withContext false
            runCatching { resolver.openOutputStream(uri)?.use { it.write(bytes) } ?: error("no stream") }.isSuccess
        }
    }
}
