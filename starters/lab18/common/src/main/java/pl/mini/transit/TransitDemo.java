package pl.mini.transit;

import pl.mini.transit.data.DataLoader;

public class TransitDemo {

    public static void main(String[] args) {
        System.out.println(DataLoader.stops().size() + " stops, " + DataLoader.lines().size() + " lines, "
                + DataLoader.departures().size() + " departures");
        // TODO (stage 1): Route, roundTrip, laziness of Iterators, fail-fast and ListIterator
        // TODO (stage 2): Network, Timetable, PathFinder, RecentSearches, MutableKey, views vs copies, Collections
        // TODO (stage 3): every report + the peek counter
    }
}
