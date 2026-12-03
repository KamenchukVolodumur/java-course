package pl.mini.shortener.service;

/** Factory: returns a generator by name: "random", "sequential" (from 1), "hash" (8 characters); anything else -&gt; IllegalArgumentException. */
public final class CodeGenerators {
    private CodeGenerators() { }

    public static CodeGenerator fromConfig(String name) {
        throw new UnsupportedOperationException("TODO");
    }
}
