package pl.mini.transit.network;

import pl.mini.transit.model.Connection;
import pl.mini.transit.model.Line;
import pl.mini.transit.model.LineType;
import pl.mini.transit.model.Stop;

import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * HashMap stopsById, Map&lt;String, Set&lt;String&gt;&gt; linesByStop (TreeSet), an adjacency list graph
 * (both directions between neighbouring stops of a line, LineType.minutesPerHop() long), EnumMap of lines by type.
 */
public class Network {

    public Network(List<Stop> stops, List<Line> lines) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The stop with this id, or Optional.empty(). */
    public Optional<Stop> stop(String id) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The numbers of the lines passing through the stop, sorted. */
    public Set<String> linesAt(String stopId) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The links from the stop to its neighbouring stops. */
    public List<Connection> connections(String stopId) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The lines of this type. */
    public List<Line> linesOfType(LineType type) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Adds a line and updates every structure. */
    public void addLine(Line line) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A live read-only view of the lines: sees lines added later. Collections.unmodifiableList. */
    public List<Line> lines() {
        throw new UnsupportedOperationException("TODO");
    }

    /** An immutable copy of the lines as they are now. List.copyOf. */
    public List<Line> snapshot() {
        throw new UnsupportedOperationException("TODO");
    }
}
