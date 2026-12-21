package com.uesteibar.zirkular.ui.files

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PictureFormatTest {
    private fun bytes(vararg parts: Any): ByteArray = parts.fold(ByteArray(0)) { acc, p ->
        acc + when (p) {
            is String -> p.toByteArray(Charsets.ISO_8859_1)
            is Int -> byteArrayOf(p.toByte())
            else -> error("unexpected $p")
        }
    }

    @Test
    fun onlyGifAndWebpMayPlayPngAndJpegStayStill() {
        assertTrue(mayMove(bytes("GIF89a", 0x2C, 0x01)))
        assertTrue(mayMove(bytes("GIF87a")))
        assertTrue(mayMove(bytes("RIFF", 0x24, 0, 0, 0, "WEBPVP8X")))

        assertFalse(mayMove(bytes(0x89, "PNG\r\n", 0x1A, "\n")))
        assertFalse(mayMove(bytes(0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, "JFIF")))
        assertFalse(mayMove(bytes("RIFF", 0x24, 0, 0, 0, "WAVEfmt ")))
        assertFalse(mayMove(bytes("RIFF")))
        assertFalse(mayMove(ByteArray(0)))
    }
}
