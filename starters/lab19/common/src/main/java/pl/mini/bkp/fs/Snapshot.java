package pl.mini.bkp.fs;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;

/** The state of a directory tree: files sorted by path plus access warnings. */
public class Snapshot {

    /**
     * Files.walkFileTree with a SimpleFileVisitor: skips directories from excludedDirs (SKIP_SUBTREE),
     * does not follow links, records visitFileFailed in the warnings and continues.
     * Size and modification time (epoch millis) come from BasicFileAttributes.
     */
    public static Snapshot scan(Path root, Set<String> excludedDirs) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** One entry for every file in all subdirectories, sorted by path. */
    public List<FileEntry> entries() {
        throw new UnsupportedOperationException("TODO");
    }

    /** The files that could not be read. */
    public List<String> warnings() {
        throw new UnsupportedOperationException("TODO");
    }
}
