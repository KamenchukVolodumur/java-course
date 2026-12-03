package pl.mini.kv.storage;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

/**
 * Records [int len][byte op][short key length][key][value] appended to a file mapped with FileChannel.map(READ_WRITE);
 * when full, the file is doubled and mapped again. A zero len marks the end.
 */
public class MappedLog implements AutoCloseable {

    public static final byte PUT = 1;
    public static final byte DEL = 2;

    public MappedLog(Path file, int initialSize) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Appends a PUT record for key and value. */
    public void appendPut(String key, byte[] value) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Appends a DEL record for key. */
    public void appendDelete(String key) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Reads the log up to the first zero len and returns the resulting state: key -&gt; the last value written, deleted keys absent. */
    public Map<String, byte[]> replay() {
        throw new UnsupportedOperationException("TODO");
    }

    /** force() and unmap (close the channel). */
    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
