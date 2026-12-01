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

    public Optional<Stop> stop(String id) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Sorted line numbers. */
    public Set<String> linesAt(String stopId) {
        throw new UnsupportedOperationException("TODO");
    }

    public List<Connection> connections(String stopId) {
        throw new UnsupportedOperationException("TODO");
    }

    public List<Line> linesOfType(LineType type) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Updates every structure. */
    public void addLine(Line line) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Collections.unmodifiableList — a live view. */
    public List<Line> lines() {
        throw new UnsupportedOperationException("TODO");
    }

    /** List.copyOf — a snapshot. */
    public List<Line> snapshot() {
        throw new UnsupportedOperationException("TODO");
    }
}
