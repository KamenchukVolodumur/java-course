package pl.mini.airport.signals;

public final class Boarding {
    private Boarding() { }

    /** passengers threads board in groups of groupSize through a CyclicBarrier; returns how many times the barrier action ran. */
    public static int board(int passengers, int groupSize) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
