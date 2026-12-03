package pl.mini.transit.iter;

import pl.mini.transit.model.Line;
import pl.mini.transit.model.Stop;

import java.util.Iterator;
import java.util.Map;

/**
 * The stops of one line in travel order; iteration goes from the first stop to the terminal one.
 * Stores a Stop[]; the iterator is fail-fast through modCount.
 */
public class Route implements Iterable<Stop> {

    public Route(Line line, Map<String, Stop> stopsById) {
        throw new UnsupportedOperationException("TODO");
    }

    public int size() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Inserts newStop after the stop with the given id and increments modCount. */
    public void insertAfter(String stopId, Stop newStop) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public Iterator<Stop> iterator() {
        throw new UnsupportedOperationException("TODO");
    }

    /** A state machine FORWARD -&gt; BACKWARD -&gt; DONE: A B C B A (the terminal stop is not repeated). */
    public Iterator<Stop> roundTrip() {
        throw new UnsupportedOperationException("TODO");
    }
}
