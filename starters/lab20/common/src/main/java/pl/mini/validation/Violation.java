package pl.mini.validation;

/** origin — "class.method:line" of the code that called validate. */
public record Violation(String path, String message, Object invalidValue, String origin) { }
