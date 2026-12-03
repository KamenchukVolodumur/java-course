package pl.mini.shortener.service;

/** Strategy. */
@FunctionalInterface
public interface CodeGenerator {

    /** Returns the code for a new short link to url. */
    String next(String url);
}
