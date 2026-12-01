package pl.mini.airport.shared;

import java.util.Optional;

/** The board of flight statuses in three implementations. */
public interface DepartureBoard {

    void update(String flight, String status);

    Optional<String> status(String flight);

    /** synchronized methods. */
    static DepartureBoard synchronizedBoard() {
        throw new UnsupportedOperationException("TODO");
    }

    /** ReentrantReadWriteLock. */
    static DepartureBoard readWriteBoard() {
        throw new UnsupportedOperationException("TODO");
    }

    /** StampedLock with tryOptimisticRead -&gt; read -&gt; validate, otherwise readLock. */
    static DepartureBoard stampedBoard() {
        throw new UnsupportedOperationException("TODO");
    }
}
