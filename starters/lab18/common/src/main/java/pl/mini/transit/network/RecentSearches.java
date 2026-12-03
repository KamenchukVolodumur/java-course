package pl.mini.transit.network;

import java.util.List;

/** The last 5 searches in a LinkedHashMap (a SequencedMap): putLast, pollFirstEntry, sequencedKeySet().reversed(). */
public class RecentSearches {

    /** Remembers the search (query -&gt; path); a repeated query moves to the end; the oldest one is removed above 5 entries. */
    public void add(String query, List<String> path) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The queries from the newest to the oldest. */
    public List<String> newestFirst() {
        throw new UnsupportedOperationException("TODO");
    }
}
