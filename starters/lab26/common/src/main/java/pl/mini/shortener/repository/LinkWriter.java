package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

public interface LinkWriter {

    /** Returns the saved link with its id; a taken code -> AliasTakenException. */
    ShortLink save(ShortLink link);

    boolean delete(String code);
}
