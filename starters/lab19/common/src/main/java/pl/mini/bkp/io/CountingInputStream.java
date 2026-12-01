package pl.mini.bkp.io;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;

/** Counts the bytes read: override read(), read(byte[], int, int) and skip. */
public class CountingInputStream extends FilterInputStream {

    public CountingInputStream(InputStream in) {
        super(in);
    }

    public long getCount() {
        throw new UnsupportedOperationException("TODO");
    }
}
