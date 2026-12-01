package pl.mini.shortener;

import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import pl.mini.shortener.domain.AliasTakenException;
import pl.mini.shortener.domain.LinkNotFoundException;
import pl.mini.shortener.domain.ShortLink;
import pl.mini.shortener.repository.JdbcLinkRepository;
import pl.mini.shortener.repository.Schema;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.*;

/** The instructor's check of stage 3 on an in-memory H2 database in PostgreSQL mode. */
@Tag("stage3")
class JdbcSpecTest {

    static final Instant NOW = Instant.parse("2025-07-01T10:00:00Z");

    JdbcDataSource ds;
    JdbcLinkRepository repo;

    @BeforeEach
    void setUp() throws Exception {
        ds = new JdbcDataSource();
        ds.setURL("jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        Schema.create(ds);
        repo = new JdbcLinkRepository(ds);
    }

    private long count(String sql) throws Exception {
        try (Connection c = ds.getConnection(); Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            rs.next();
            return rs.getLong(1);
        }
    }

    private ShortLink link(String code) {
        return new ShortLink(null, code, "https://example.com/" + code, NOW, NOW.plus(7, ChronoUnit.DAYS), 0);
    }

    @Test
    void saveAndFind() {
        ShortLink saved = repo.save(link("promo"));
        assertThat(saved.id()).isNotNull();
        ShortLink found = repo.findByCode("promo").orElseThrow();
        assertThat(found.url()).isEqualTo("https://example.com/promo");
        assertThat(found.createdAt()).isEqualTo(NOW);
        assertThat(found.expiresAt()).isEqualTo(NOW.plus(7, ChronoUnit.DAYS));
        assertThat(repo.findByCode("nope")).isEmpty();
        assertThatThrownBy(() -> repo.save(link("promo"))).isInstanceOf(AliasTakenException.class);
        assertThat(repo.delete("promo")).isTrue();
        assertThat(repo.delete("promo")).isFalse();
    }

    @Test
    void sqlInjectionDoesNotWork() {
        repo.save(link("a"));
        repo.save(link("b"));
        assertThat(repo.findByCode("x' OR '1'='1")).isEmpty();
    }

    @Test
    void recordClickIsATransaction() throws Exception {
        repo.save(link("promo"));
        repo.recordClick("promo", "google.com", NOW);
        repo.recordClick("promo", null, NOW.plusSeconds(5));
        assertThat(repo.findByCode("promo").orElseThrow().clicks()).isEqualTo(2);
        assertThat(count("SELECT COUNT(*) FROM clicks")).isEqualTo(2);
        assertThatThrownBy(() -> repo.recordClick("missing", "x", NOW)).isInstanceOf(LinkNotFoundException.class);
        assertThat(count("SELECT COUNT(*) FROM clicks")).isEqualTo(2);
        String tooLong = "r".repeat(300);
        assertThatThrownBy(() -> repo.recordClick("promo", tooLong, NOW)).isInstanceOf(RuntimeException.class);
        assertThat(count("SELECT COUNT(*) FROM clicks")).as("nothing written after a failure").isEqualTo(2);
        assertThat(repo.findByCode("promo").orElseThrow().clicks()).isEqualTo(2);
    }

    @Test
    void batchImport(@TempDir Path dir) throws Exception {
        Path csv = Files.writeString(dir.resolve("links.csv"),
                IntStream.range(0, 10_000).mapToObj(i -> "c" + i + ",https://example.com/" + i).collect(Collectors.joining("\n")));
        assertThat(repo.importCsv(csv, NOW)).isEqualTo(10_000);
        assertThat(count("SELECT COUNT(*) FROM links")).isEqualTo(10_000);
        assertThat(repo.findByCode("c9999").orElseThrow().url()).isEqualTo("https://example.com/9999");
    }

    @Test
    void topLinksReport() {
        for (String c : new String[]{"a", "b", "c"}) repo.save(link(c));
        for (int i = 0; i < 3; i++) repo.recordClick("b", null, NOW.plusSeconds(i));
        repo.recordClick("a", null, NOW);
        repo.recordClick("c", null, NOW);
        repo.recordClick("a", null, NOW.minus(30, ChronoUnit.DAYS));
        assertThat(repo.topLinks(NOW.minus(7, ChronoUnit.DAYS), 2))
                .containsExactly(new JdbcLinkRepository.LinkCount("b", 3), new JdbcLinkRepository.LinkCount("a", 1));
    }
}
