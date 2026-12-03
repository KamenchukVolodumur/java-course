package pl.mini.bkp.index;

import pl.mini.bkp.fs.FileEntry;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;

public final class IndexReader {
    private IndexReader() { }

    /**
     * Reads the index and returns the entries in the order they were written.
     * DataInputStream; a wrong magic -&gt; IOException("not a bkp index");
     * a truncated file -&gt; EOFException whose message says how many entries were read.
     */
    public static List<FileEntry> read(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
