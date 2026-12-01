package pl.mini.textkit.lang;

/** Stage 4: parameter passing and overloading. */
public final class Params {
    private Params() { }

    public record MinMax(int min, int max) { }

    public static MinMax minMax(int first, int... rest) {
        throw new UnsupportedOperationException("TODO");
    }

    public static void swap(int a, int b) {
        throw new UnsupportedOperationException("TODO");
    }

    public static void swap(int[] arr, int i, int j) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Does sb = new StringBuilder(). */
    public static void reset(StringBuilder sb) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Does sb.setLength(0). */
    public static void clear(StringBuilder sb) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A default value through overloading: greet(name, "Hello"). */
    public static String greet(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    /** "Hello, Ann!". */
    public static String greet(String name, String greeting) {
        throw new UnsupportedOperationException("TODO");
    }
}
