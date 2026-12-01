package pl.mini.bkp.fs;

import java.io.IOException;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

public final class Cleanup {
    private Cleanup() { }

    /** Files.find with a BiPredicate and a PathMatcher("glob:" + glob); older = last modified more than olderThan ago. */
    public static List<Path> findOld(Path root, String glob, Duration olderThan) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** A DirectoryStream with the filter "*.{zip,idx}", sorted by name. */
    public static List<Path> listTop(Path dir) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
