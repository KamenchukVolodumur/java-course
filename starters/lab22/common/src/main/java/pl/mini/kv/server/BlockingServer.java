package pl.mini.kv.server;

import java.io.IOException;

/** A ServerSocket (backlog 50, reuseAddress), a virtual thread per client; client sockets: tcpNoDelay, soTimeout 30 s, keepAlive. */
public class BlockingServer implements AutoCloseable {

    public BlockingServer(int port, Store store) {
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
