package pl.mini.shortener.service;

/** 7 base62 characters from a SecureRandom. */
public class RandomCodeGenerator implements CodeGenerator {

    @Override
    public String next(String url) {
        throw new UnsupportedOperationException("TODO");
    }
}
