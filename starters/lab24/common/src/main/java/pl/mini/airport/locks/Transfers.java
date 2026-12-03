package pl.mini.airport.locks;

import java.util.concurrent.TimeUnit;

public final class Transfers {
    private Transfers() { }

    /**
     * Each method moves pax passengers from gate from to gate to: from loses pax, to gains pax, and nobody
     * sees the state in between.
     * Given: the naive version that deadlocks when A -&gt; B and B -&gt; A run at the same time.
     */
    public static void moveNaive(Gate from, Gate to, int pax) {
        synchronized (from) {
            synchronized (to) {
                from.remove(pax);
                to.add(pax);
            }
        }
    }

    /** Fix 1: always lock the gate with the smaller id first (Gate.lock()). */
    public static void moveOrdered(Gate from, Gate to, int pax) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Fix 2: tryLock(timeout) on both gates; on failure release, pause randomly and retry. */
    public static void moveTryLock(Gate from, Gate to, int pax) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
