package pl.mini.shortener.service;

import pl.mini.shortener.domain.ShortLink;
import pl.mini.shortener.domain.ShortenRequest;
import pl.mini.shortener.repository.LinkReader;
import pl.mini.shortener.repository.LinkWriter;

import java.time.Clock;
import java.util.Optional;

/** DIP: depends only on interfaces passed to the constructor; time comes from the Clock. */
public class LinkService {

    public LinkService(LinkReader reader, LinkWriter writer, CodeGenerator generator, Clock clock) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Subscribes a listener to visits. */
    public void addListener(ClickListener listener) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Uses the alias or generates a code; a taken alias -&gt; AliasTakenException (a generated code that is taken is regenerated).
     * expiresAt = now + ttl; clicks = 0. Returns what the writer saved.
     */
    public ShortLink shorten(ShortenRequest request) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Unknown -&gt; LinkNotFoundException, expired -&gt; LinkExpiredException; otherwise notifies every listener
     * (a failing listener is logged and ignored) and returns the link.
     */
    public ShortLink resolve(String code, String referrer) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A lookup without counting a click (for the stats endpoint). */
    public Optional<ShortLink> find(String code) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Deletes the link; true if it existed. */
    public boolean delete(String code) {
        throw new UnsupportedOperationException("TODO");
    }
}
