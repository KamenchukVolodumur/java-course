package pl.mini.bkp.io;

import java.io.IOException;
import java.nio.file.Path;

public final class Gzip {
    private Gzip() { }

    /** Compresses the file src into the GZIP file dst. */
    public static void compress(Path src, Path dst) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Decompresses the GZIP file src into dst: decompress(compress(f)) gives bytes identical to f. */
    public static void decompress(Path src, Path dst) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
