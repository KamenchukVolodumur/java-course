package pl.mini.transit.network;

import java.util.List;

public class PathFinder {

    public PathFinder(Network network) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The path with the fewest hops: stop ids from from to to inclusive; unreachable -&gt; an empty list. BFS with ArrayDeque. */
    public List<String> fewestStops(String from, String to) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The path with the smallest total time (Connection.minutes): stop ids from from to to inclusive;
     * unreachable -&gt; an empty list. Dijkstra with PriorityQueue&lt;Node&gt;,
     * record Node(String stop, int dist) implements Comparable&lt;Node&gt;.
     */
    public List<String> fastest(String from, String to) {
        throw new UnsupportedOperationException("TODO");
    }
}
