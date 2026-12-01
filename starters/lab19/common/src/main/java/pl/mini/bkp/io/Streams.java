package pl.mini.bkp.io;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Path;

public final class Streams {
    private Streams() { }

    /** A manual read(byte[]) / write(byte[], 0, n) loop; returns the number of bytes; does not close the streams. */
    public static long copy(InputStream in, OutputStream out, int bufferSize) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** RandomAccessFile: seek + readFully. */
    public static byte[] readRange(Path file, long offset, int length) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
