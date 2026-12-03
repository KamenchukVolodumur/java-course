package pl.mini.textkit.lang;

/** Stage 4: parameter passing and overloading. */
public final class Params {
    private Params() { }

    public record MinMax(int min, int max) { }

    /** Returns the smallest and the largest argument as one record: minMax(4, 9, 2) -&gt; MinMax[min=2, max=9]. */
    public static MinMax minMax(int first, int... rest) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Swaps the values of parameters a and b (inside the method). */
    public static void swap(int a, int b) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Swaps the elements arr[i] and arr[j]. */
    public static void swap(int[] arr, int i, int j) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Assigns a new empty object to the parameter: sb = new StringBuilder(). */
    public static void reset(StringBuilder sb) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Clears the contents of the object passed in: sb.setLength(0). */
    public static void clear(StringBuilder sb) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The same with the default greeting — simply calls greet(name, "Hello"): greet("Ann") -&gt; "Hello, Ann!". */
    public static String greet(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns a greeting: greet("Ann", "Hi") -&gt; "Hi, Ann!". */
    public static String greet(String name, String greeting) {
        throw new UnsupportedOperationException("TODO");
    }
}
