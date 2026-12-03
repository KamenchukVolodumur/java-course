package pl.mini.bkp.fs;

import java.io.IOException;
import java.nio.file.Path;

public final class DiskSpace {
    private DiskSpace() { }

    /**
     * Checks that the volume holding target has at least needed bytes free (FileStore.getUsableSpace());
     * if so does nothing, otherwise -&gt; IOException("not enough space on &lt;store&gt;: need X MB, have Y MB").
     */
    public static void check(Path target, long needed) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
