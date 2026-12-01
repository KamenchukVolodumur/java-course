package pl.mini.shortener.domain;

/** The link has expired (HTTP 410). */
public class LinkExpiredException extends RuntimeException {

    public LinkExpiredException(String message) {
        super(message);
    }

    public LinkExpiredException(String message, Throwable cause) {
        super(message, cause);
    }
}
