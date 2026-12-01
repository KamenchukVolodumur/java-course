package pl.mini.transit.network;

import java.util.List;

/** The last 5 searches in a LinkedHashMap (a SequencedMap): putLast, pollFirstEntry, sequencedKeySet().reversed(). */
public class RecentSearches {

    /** A repeated query moves to the end; the oldest one is removed above 5 entries. */
    public void add(String query, List<String> path) {
        throw new UnsupportedOperationException("TODO");
    }

    public List<String> newestFirst() {
        throw new UnsupportedOperationException("TODO");
    }
}
