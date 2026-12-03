package pl.mini.bkp.io;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Path;

public final class Streams {
    private Streams() { }

    /**
     * Copies everything from in to out in chunks of bufferSize bytes and returns the number of bytes copied.
     * A manual read(byte[]) / write(byte[], 0, n) loop; does not close the streams.
     */
    public static long copy(InputStream in, OutputStream out, int bufferSize) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns length bytes of the file starting at offset, without reading from the start. RandomAccessFile: seek + readFully. */
    public static byte[] readRange(Path file, long offset, int length) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
