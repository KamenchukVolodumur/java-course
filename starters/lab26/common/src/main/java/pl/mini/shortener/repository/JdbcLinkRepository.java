package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

import javax.sql.DataSource;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** PreparedStatement only. A UNIQUE violation (SQLState 23505) -&gt; AliasTakenException. */
public class JdbcLinkRepository implements LinkReader, LinkWriter {

    public record LinkCount(String code, long clicks) { }

    public JdbcLinkRepository(DataSource dataSource) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public Optional<ShortLink> findByCode(String code) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The generated id through RETURN_GENERATED_KEYS. */
    @Override
    public ShortLink save(ShortLink link) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public boolean delete(String code) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Records a visit to the link and increments its counter.
     * One transaction: INSERT into clicks + UPDATE links SET clicks = clicks + 1; rollback on any failure.
     * An unknown code -&gt; LinkNotFoundException and nothing is written.
     */
    public void recordClick(String code, String referrer, Instant at) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Adds the links from a CSV file with lines "code,url" and returns the number of imported links.
     * addBatch / executeBatch in one transaction.
     */
    public int importCsv(Path file, Instant createdAt) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The limit links with the most clicks after since (ties by code), e.g. the top 10 over the last 7 days.
     * JOIN + GROUP BY + ORDER BY + LIMIT.
     */
    public List<LinkCount> topLinks(Instant since, int limit) {
        throw new UnsupportedOperationException("TODO");
    }
}
