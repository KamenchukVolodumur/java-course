package pl.mini.kv.udp;

import java.io.IOException;
import java.time.Duration;

/** A DatagramChannel: "PING &lt;id&gt;" -&gt; "PONG &lt;id&gt;". */
public class PingService implements AutoCloseable {

    public PingService(int port) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Binds (port 0 = any free port), answers in the background, returns the actual port. */
    public int start() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Pings the service: true if a PONG with the same id arrived. Up to attempts tries with the given timeout
     * each; answers with a foreign id are ignored.
     */
    public static boolean ping(String host, int port, int attempts, Duration timeout) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
