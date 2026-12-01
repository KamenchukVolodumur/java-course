package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

import java.util.Optional;

public interface LinkReader {

    Optional<ShortLink> findByCode(String code);
}
