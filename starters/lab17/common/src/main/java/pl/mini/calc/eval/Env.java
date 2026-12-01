package pl.mini.calc.eval;

import java.util.List;
import java.util.Optional;
import java.util.OptionalDouble;

/** Immutable: with(...) returns a new Env. */
public final class Env {

    public static Env empty() {
        throw new UnsupportedOperationException("TODO");
    }

    public Env with(String name, double value) {
        throw new UnsupportedOperationException("TODO");
    }

    public Optional<Double> lookup(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    public OptionalDouble lookupDouble(String name) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Sums the values skipping null elements. */
    public static double sumDefined(List<Double> values) {
        throw new UnsupportedOperationException("TODO");
    }
}
