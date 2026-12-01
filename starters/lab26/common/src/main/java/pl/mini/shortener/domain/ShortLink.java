package pl.mini.shortener.domain;

import java.time.Clock;
import java.time.Instant;

/** id is null until the link is saved; expiresAt is null for links without a TTL. */
public record ShortLink(Long id, String code, String url, Instant createdAt, Instant expiresAt, long clicks) {

    public boolean isExpired(Clock clock) {
        throw new UnsupportedOperationException("TODO");
    }

    public ShortLink withId(Long id) {
        return new ShortLink(id, code, url, createdAt, expiresAt, clicks);
    }
}
