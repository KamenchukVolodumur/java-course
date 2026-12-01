package pl.mini.kv.json;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Map;

/** snapshot.json: {"takenAt": "2025-07-01T10:00:00Z", "data": {"key": {"type": ...}, ...}}. */
public final class Snapshots {
    private Snapshots() { }

    public record Snapshot(Instant takenAt, Map<String, Value> data) { }

    /** INDENT_OUTPUT, JavaTimeModule, dates as ISO strings (WRITE_DATES_AS_TIMESTAMPS disabled). */
    public static ObjectMapper mapper() {
        throw new UnsupportedOperationException("TODO");
    }

    public static void save(Path file, Snapshot snapshot) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** The same format written in streaming mode with a JsonGenerator, without building a tree. */
    public static void saveStreaming(Path file, Snapshot snapshot) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    public static Snapshot load(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
