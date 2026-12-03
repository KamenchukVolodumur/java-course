package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

import java.util.Optional;

public interface LinkReader {

    /** The link with this code, or Optional.empty(). */
    Optional<ShortLink> findByCode(String code);
}
