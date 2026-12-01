package pl.mini.shortener.service;

/** Strategy. */
@FunctionalInterface
public interface CodeGenerator {

    String next(String url);
}
