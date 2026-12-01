package pl.mini.bkp.io;

import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.file.Path;
import java.util.Optional;

public final class Charsets {
    private Charsets() { }

    /** Through a Reader and a Writer. */
    public static void convert(Path src, Charset from, Path dst, Charset to) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** The BOM of UTF-8 (EF BB BF), UTF-16LE (FF FE), UTF-16BE (FE FF); none -&gt; empty. */
    public static Optional<Charset> detectBom(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
