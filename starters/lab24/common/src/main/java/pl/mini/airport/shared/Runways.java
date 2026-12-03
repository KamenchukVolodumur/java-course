package pl.mini.airport.shared;

import java.time.Duration;

/** A Semaphore with count permits. */
public class Runways {

    public Runways(int count) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * If a runway frees up within timeout, runs landing, releases the runway (in finally) and returns true;
     * otherwise returns false (the plane is "holding"). tryAcquire(timeout).
     */
    public boolean tryLand(Duration timeout, Runnable landing) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
