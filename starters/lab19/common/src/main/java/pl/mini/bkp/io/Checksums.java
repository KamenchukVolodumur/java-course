package pl.mini.bkp.io;

import java.io.IOException;
import java.nio.file.Path;

public final class Checksums {
    private Checksums() { }

    /** The CRC32 checksum of the file's contents. CheckedInputStream with CRC32, an 8 KB buffer. */
    public static long crc32(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
