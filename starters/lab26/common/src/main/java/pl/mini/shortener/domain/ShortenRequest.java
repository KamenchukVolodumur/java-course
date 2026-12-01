package pl.mini.shortener.domain;

import java.time.Duration;
import java.util.Optional;

/**
 * A Builder: the url is required (http/https, checked through URI), alias matches [A-Za-z0-9_-]{3,32}.
 * Invalid data -&gt; IllegalArgumentException from build().
 */
public final class ShortenRequest {

    public static Builder builder(String url) {
        throw new UnsupportedOperationException("TODO");
    }

    public String url() { throw new UnsupportedOperationException("TODO"); }

    public Optional<String> alias() { throw new UnsupportedOperationException("TODO"); }

    public Optional<Duration> ttl() { throw new UnsupportedOperationException("TODO"); }

    public Optional<String> owner() { throw new UnsupportedOperationException("TODO"); }

    public static final class Builder {

        public Builder alias(String alias) { throw new UnsupportedOperationException("TODO"); }

        public Builder ttl(Duration ttl) { throw new UnsupportedOperationException("TODO"); }

        public Builder owner(String owner) { throw new UnsupportedOperationException("TODO"); }

        public ShortenRequest build() { throw new UnsupportedOperationException("TODO"); }
    }
}
