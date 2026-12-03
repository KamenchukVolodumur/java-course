package pl.mini.airport.locks;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Optional;

/** FileChannel.tryLock() on airport.lock: only one dispatcher process at a time. */
public class DispatcherLock implements AutoCloseable {

    /** The lock if no other process holds it, otherwise Optional.empty(); close() releases it. */
    public static Optional<DispatcherLock> tryAcquire(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
