package pl.mini.airport.locks;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Optional;

/** FileChannel.tryLock() on airport.lock: only one dispatcher process at a time. */
public class DispatcherLock implements AutoCloseable {

    /** Empty if another process holds the lock. */
    public static Optional<DispatcherLock> tryAcquire(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
