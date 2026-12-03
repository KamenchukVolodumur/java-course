package pl.mini.calc.eval;

import java.util.function.DoubleUnaryOperator;

/** A registry Map&lt;String, DoubleUnaryOperator&gt;: sqrt, abs, sin, cos, ln via method references. */
public final class Functions {
    private Functions() { }

    /**
     * Returns the function by name. Unknown -&gt; EvalException("unknown function: foo") with the internal
     * NoSuchElementException as the cause.
     */
    public static DoubleUnaryOperator get(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Adds (or replaces) a function: after register("twice", v -&gt; 2 * v) the expression twice(3) gives 6. */
    public static void register(String name, DoubleUnaryOperator f) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Registers under newName the function "first, then second" (first.andThen(second)):
     * compose("sqrtabs", "abs", "sqrt") -&gt; sqrtabs(-16) = 4.
     */
    public static void compose(String newName, String first, String second) {
        throw new UnsupportedOperationException("TODO");
    }
}
