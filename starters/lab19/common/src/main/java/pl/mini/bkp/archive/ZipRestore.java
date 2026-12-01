package pl.mini.bkp.archive;

import java.io.IOException;
import java.nio.file.Path;

public final class ZipRestore {
    private ZipRestore() { }

    /**
     * Restores the state as of backup number: unpacks backups 1..number in order, deleting the files from deleted.txt.
     * manifest.properties and deleted.txt are not restored. An entry escaping target (Zip Slip) -&gt; IOException.
     */
    public static void restore(Path backupDir, int number, Path target) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
