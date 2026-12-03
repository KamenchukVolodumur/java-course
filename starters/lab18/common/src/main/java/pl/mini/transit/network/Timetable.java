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

    /**
     * The n nearest departures from the stop starting at from inclusive (tailMap(from, true)); if fewer remain
     * until the end of the day, continues from the start of the day (the timetable is daily).
     */
    public List<Departure> next(String stopId, LocalTime from, int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The last departure from the stop strictly before t, or Optional.empty(). */
    public Optional<Departure> lastBefore(String stopId, LocalTime t) {
        throw new UnsupportedOperationException("TODO");
    }
}
