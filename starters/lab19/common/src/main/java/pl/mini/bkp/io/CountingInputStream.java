package pl.mini.bkp.io;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * A stream wrapper: reads exactly like the wrapped stream and counts the bytes read and skipped (getCount()).
 * Override read(), read(byte[], int, int) and skip.
 */
public class CountingInputStream extends FilterInputStream {

    public CountingInputStream(InputStream in) {
        super(in);
    }

    public long getCount() {
        throw new UnsupportedOperationException("TODO");
    }
}
