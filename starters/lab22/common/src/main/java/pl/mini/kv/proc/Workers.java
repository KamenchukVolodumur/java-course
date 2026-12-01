package pl.mini.kv.proc;

import java.io.IOException;

/**
 * Starts a child JVM with the same command: ProcessHandle.current().info().command() +
 * -cp System.getProperty("java.class.path") + pl.mini.kv.Kvd --worker. stderr of the child goes to a file.
 */
public class Workers implements AutoCloseable {

    public Workers() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Sends "HASH text" to the child and returns its answer (the SHA-256 hex of the UTF-8 bytes). */
    public String hash(String text) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Closes the child's stdin and waits for it to exit; returns the exit code. */
    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
