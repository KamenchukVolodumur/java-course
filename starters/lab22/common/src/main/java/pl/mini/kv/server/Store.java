package pl.mini.kv.server;

import pl.mini.kv.proto.Command;
import pl.mini.kv.proto.Response;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/** A ConcurrentHashMap&lt;String, byte[]&gt;. */
public class Store {

    public Optional<byte[]> get(String key) { throw new UnsupportedOperationException("TODO"); }

    public void put(String key, byte[] value) { throw new UnsupportedOperationException("TODO"); }

    public boolean delete(String key) { throw new UnsupportedOperationException("TODO"); }

    /** Sorted. */
    public List<String> keys(String prefix) { throw new UnsupportedOperationException("TODO"); }

    /** Executes a command (a switch over the sealed Command). */
    public Response handle(Command command) { throw new UnsupportedOperationException("TODO"); }

    /** Stage 4: ObjectOutputStream; the cache field is transient, serialVersionUID is explicit. */
    public void exportBinary(Path file) throws IOException { throw new UnsupportedOperationException("TODO"); }

    /** Stage 4: ObjectInputStream with an ObjectInputFilter (only your classes and java.lang/java.util). */
    public void importBinary(Path file) throws IOException { throw new UnsupportedOperationException("TODO"); }
}
