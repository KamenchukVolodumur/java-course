package pl.mini.kv.client;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

/** Synchronous, over one socket; a dropped connection -&gt; one automatic reconnect attempt. */
public class KvClient implements AutoCloseable {

    public KvClient(String host, int port) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    public Optional<byte[]> get(String key) throws IOException { throw new UnsupportedOperationException("TODO"); }

    public void put(String key, byte[] value) throws IOException { throw new UnsupportedOperationException("TODO"); }

    public boolean delete(String key) throws IOException { throw new UnsupportedOperationException("TODO"); }

    public List<String> keys(String prefix) throws IOException { throw new UnsupportedOperationException("TODO"); }

    @Override
    public void close() throws IOException { throw new UnsupportedOperationException("TODO"); }
}
