package pl.mini.shortener.service;

/** The first length base62 characters of the SHA-256 of the URL (the same URL -&gt; the same code). */
public class HashCodeGenerator implements CodeGenerator {

    public HashCodeGenerator(int length) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public String next(String url) {
        throw new UnsupportedOperationException("TODO");
    }
}
