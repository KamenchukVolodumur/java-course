package pl.mini.shortener.repository;

import javax.sql.DataSource;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/** Given: runs schema.sql from the resources (statements separated by ";"). */
public final class Schema {
    private Schema() { }

    public static void create(DataSource ds) throws SQLException {
        String sql;
        try (InputStream in = Schema.class.getResourceAsStream("/schema.sql")) {
            sql = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        try (Connection c = ds.getConnection(); Statement st = c.createStatement()) {
            for (String part : sql.split(";")) if (!part.isBlank()) st.execute(part);
        }
    }
}
