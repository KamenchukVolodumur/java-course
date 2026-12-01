package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

import java.util.Optional;

/** A ConcurrentHashMap by code; ids from an AtomicLong. */
public class InMemoryLinkRepository implements LinkReader, LinkWriter {

    @Override
    public Optional<ShortLink> findByCode(String code) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public ShortLink save(ShortLink link) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public boolean delete(String code) {
        throw new UnsupportedOperationException("TODO");
    }
}
