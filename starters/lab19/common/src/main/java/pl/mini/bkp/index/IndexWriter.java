package pl.mini.bkp.index;

import pl.mini.bkp.fs.FileEntry;

import java.io.IOException;
import java.nio.file.Path;

/**
 * Writes an index file: the constructor creates it, add(entry) appends an entry, close() finishes it.
 * DataOutputStream(BufferedOutputStream(...)): writes count = 0 first, appends entries,
 * and close() updates the header in place with RandomAccessFile (seek(COUNT_OFFSET) + writeInt).
 */
public class IndexWriter implements AutoCloseable {

    public IndexWriter(Path file, long createdAt) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    public void add(FileEntry entry) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
