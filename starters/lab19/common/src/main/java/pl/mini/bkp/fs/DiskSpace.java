package pl.mini.bkp.fs;

import java.io.IOException;
import java.nio.file.Path;

public final class DiskSpace {
    private DiskSpace() { }

    /** FileStore.getUsableSpace(); not enough -&gt; IOException("not enough space on &lt;store&gt;: need X MB, have Y MB"). */
    public static void check(Path target, long needed) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
