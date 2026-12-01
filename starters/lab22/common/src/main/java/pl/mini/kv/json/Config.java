package pl.mini.kv.json;

import java.io.IOException;
import java.nio.file.Path;

/** kvd.json; port is required (@JsonProperty(required = true)), unknown fields are an error. */
public record Config(int port, String dataDir) {

    public static Config load(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
