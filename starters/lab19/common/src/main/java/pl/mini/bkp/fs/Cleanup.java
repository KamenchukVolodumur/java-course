package pl.mini.bkp.fs;

import java.io.IOException;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

public final class Cleanup {
    private Cleanup() { }

    /**
     * The files in root and its subdirectories that match glob ("**&#47;*.tmp") and were last modified more than
     * olderThan ago. Files.find with a BiPredicate and a PathMatcher("glob:" + glob).
     */
    public static List<Path> findOld(Path root, String glob, Duration olderThan) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** The *.zip and *.idx files directly in dir (no subdirectories), sorted by name. A DirectoryStream with the filter "*.{zip,idx}". */
    public static List<Path> listTop(Path dir) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
