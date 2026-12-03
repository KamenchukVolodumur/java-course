package pl.mini.kv.server;

import pl.mini.kv.proto.Command;
import pl.mini.kv.proto.Response;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/** A ConcurrentHashMap&lt;String, byte[]&gt;. */
public class Store {

    /** The key's value, or Optional.empty(). */
    public Optional<byte[]> get(String key) { throw new UnsupportedOperationException("TODO"); }

    /** Stores the value, replacing the old one if the key exists. */
    public void put(String key, byte[] value) { throw new UnsupportedOperationException("TODO"); }

    /** Deletes the key; true if it was there. */
    public boolean delete(String key) { throw new UnsupportedOperationException("TODO"); }

    /** All keys starting with prefix, in alphabetical order ("" — all keys). */
    public List<String> keys(String prefix) { throw new UnsupportedOperationException("TODO"); }

    /** Executes a command and returns the response (OK, NOT_FOUND or ERROR); a switch over the sealed Command. */
    public Response handle(Command command) { throw new UnsupportedOperationException("TODO"); }

    /** Stage 4: ObjectOutputStream; the cache field is transient, serialVersionUID is explicit. */
    public void exportBinary(Path file) throws IOException { throw new UnsupportedOperationException("TODO"); }

    /** Stage 4: ObjectInputStream with an ObjectInputFilter (only your classes and java.lang/java.util). */
    public void importBinary(Path file) throws IOException { throw new UnsupportedOperationException("TODO"); }
}
