package pl.mini.airport.memory;

/** Stage 1: threads x perThread increments of a shared counter in each variant. */
public final class Counters {
    private Counters() { }

    public enum Variant { PLAIN, VOLATILE, SYNCHRONIZED, ATOMIC_LONG, LONG_ADDER, VAR_HANDLE }

    /** Starts the threads, waits for them and returns the final value of the counter. */
    public static long run(Variant variant, int threads, int perThread) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
