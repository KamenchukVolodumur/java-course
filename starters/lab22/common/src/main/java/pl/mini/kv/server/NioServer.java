package pl.mini.kv.server;

import java.io.IOException;

/** The same protocol on one thread: ServerSocketChannel + Selector, a read buffer for incomplete frames and a write queue per key. */
public class NioServer implements AutoCloseable {

    public NioServer(int port, Store store) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Binds (port 0 = any free port), starts accepting in the background and returns the actual port. */
    public int start() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Closes the server socket, which unblocks accept(), and stops the threads. */
    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
