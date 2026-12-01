package pl.mini.bkp.archive;

import java.io.IOException;
import java.nio.file.Path;

public final class ZipBackup {
    private ZipBackup() { }

    /**
     * Creates backup-NNNN.zip and backup-NNNN.idx in backupDir (NNNN = the next number, starting at 0001).
     * The first backup is full; the next ones contain only new or changed files (size, modified or crc differ)
     * and deleted.txt with the deleted paths (one per line). manifest.properties is added through a ZIP file system.
     * Directories ".git" and "target" are excluded. Returns the path of the created zip.
     */
    public static Path backup(Path source, Path backupDir) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
