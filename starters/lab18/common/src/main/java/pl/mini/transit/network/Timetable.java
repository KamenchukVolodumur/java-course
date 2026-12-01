package pl.mini.transit.network;

import pl.mini.transit.model.Departure;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

/** For every stop a TreeMap&lt;LocalTime, List&lt;Departure&gt;&gt;. */
public class Timetable {

    public Timetable(List<Departure> departures) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The n nearest departures starting at from (tailMap(from, true)), continuing from the start of the day. */
    public List<Departure> next(String stopId, LocalTime from, int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The last departure strictly before t. */
    public Optional<Departure> lastBefore(String stopId, LocalTime t) {
        throw new UnsupportedOperationException("TODO");
    }
}
