package pl.mini.kv.storage;

import java.io.IOException;
import java.nio.file.Path;

/** A 16-byte file mapped by several processes; an atomic increment through a VarHandle over a MemorySegment or a FileLock. */
public class SharedCounter implements AutoCloseable {

    public SharedCounter(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Atomically increments the counter shared by all processes and returns the new value. */
    public long increment() {
        throw new UnsupportedOperationException("TODO");
    }

    /** The current value of the counter. */
    public long get() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
