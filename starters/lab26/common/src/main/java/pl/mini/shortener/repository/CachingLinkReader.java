package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

import java.util.Optional;

/** Decorator: an LRU cache (a LinkedHashMap with accessOrder and removeEldestEntry) in front of any LinkReader. */
public class CachingLinkReader implements LinkReader {

    public CachingLinkReader(LinkReader delegate, int capacity) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Only found links are cached; DEBUG log for hits and misses. */
    @Override
    public Optional<ShortLink> findByCode(String code) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Removes a code from the cache (call it after delete). */
    public void evict(String code) {
        throw new UnsupportedOperationException("TODO");
    }
}
