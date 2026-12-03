package pl.mini.bkp.index;

import pl.mini.bkp.fs.FileEntry;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

/**
 * The format of backup-NNNN.idx:
 * int magic = 0x424B5031 ("BKP1"), short version = 1, int count, long createdAt (epoch millis),
 * then count entries: UTF path, long size, long modified, long crc.
 */
public final class IndexFile {
    private IndexFile() { }

    public static final int MAGIC = 0x424B5031;
    public static final short VERSION = 1;
    /** The offset of the count field: after the int magic and the short version. */
    public static final long COUNT_OFFSET = 6;

    /** The index's entries as a map path -&gt; entry, used by ZipBackup to find changes. */
    public static Map<String, FileEntry> load(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
