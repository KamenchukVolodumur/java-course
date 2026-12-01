package pl.mini.shortener.domain;

/** The alias is already used (HTTP 409). */
public class AliasTakenException extends RuntimeException {

    public AliasTakenException(String message) {
        super(message);
    }

    public AliasTakenException(String message, Throwable cause) {
        super(message, cause);
    }
}
