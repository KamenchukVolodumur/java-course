package pl.mini.shortener.repository;

import pl.mini.shortener.domain.ShortLink;

public interface LinkWriter {

    /** Stores the link and returns it with its id; a taken code -&gt; AliasTakenException. */
    ShortLink save(ShortLink link);

    /** Deletes the link; true if it existed. */
    boolean delete(String code);
}
