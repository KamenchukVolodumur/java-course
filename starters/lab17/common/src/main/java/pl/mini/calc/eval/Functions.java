package pl.mini.calc.eval;

import java.util.function.DoubleUnaryOperator;

/** A registry Map&lt;String, DoubleUnaryOperator&gt;: sqrt, abs, sin, cos, ln via method references. */
public final class Functions {
    private Functions() { }

    /** Unknown -&gt; EvalException("unknown function: foo") with the internal NoSuchElementException as the cause. */
    public static DoubleUnaryOperator get(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    public static void register(String name, DoubleUnaryOperator f) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A new function: first.andThen(second). */
    public static void compose(String newName, String first, String second) {
        throw new UnsupportedOperationException("TODO");
    }
}
