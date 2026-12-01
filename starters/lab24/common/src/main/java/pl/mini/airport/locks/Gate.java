package pl.mini.airport.locks;

import java.util.concurrent.locks.ReentrantLock;

/** Given (stage 2 changes it): a gate with an id, a passenger count and its own lock. */
public class Gate {

    private final String id;
    private final ReentrantLock lock = new ReentrantLock();
    private int passengers;

    public Gate(String id, int passengers) {
        this.id = id;
        this.passengers = passengers;
    }

    public String id() { return id; }

    public ReentrantLock lock() { return lock; }

    /** Not thread-safe on its own: callers hold the right locks. */
    public int passengers() { return passengers; }

    public void add(int pax) { passengers += pax; }

    public void remove(int pax) { passengers -= pax; }
}
