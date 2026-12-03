package pl.mini.calc.io;

import java.io.IOException;
import java.nio.file.Path;

/**
 * A calculation log: write(input, result) appends one line with the time, the expression and the result,
 * "2025-03-01 12:00:05 | 2 + 2 = 4" (numbers in Locale.ROOT, whole numbers without ".0").
 * close() is idempotent; write after close -&gt; IllegalStateException.
 * A Cleaner prints "HistoryLog was not closed!" to stderr if the object became unreachable without close().
 */
public class HistoryLog implements AutoCloseable {

    public HistoryLog(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    public void write(String input, double result) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() throws IOException {
        throw new UnsupportedOperationException("TODO");
    }
}
