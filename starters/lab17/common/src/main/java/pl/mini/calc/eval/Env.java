package pl.mini.calc.eval;

import java.util.List;
import java.util.Optional;
import java.util.OptionalDouble;

/** An immutable set of variable values: with(...) returns a new Env. */
public final class Env {

    /** An Env without variables. */
    public static Env empty() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns a new Env with the variable added (or replaced); this one is unchanged. */
    public Env with(String name, double value) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The variable's value, or Optional.empty() if there is none. */
    public Optional<Double> lookup(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The same as lookup, as an OptionalDouble. */
    public OptionalDouble lookupDouble(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The sum of the values without the null elements: [1.0, null, 2.5] -&gt; 3.5. Objects.requireNonNullElse. */
    public static double sumDefined(List<Double> values) {
        throw new UnsupportedOperationException("TODO");
    }
}
