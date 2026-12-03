package pl.mini.transit.report;

import pl.mini.transit.model.Departure;
import pl.mini.transit.model.Line;
import pl.mini.transit.model.LineType;
import pl.mini.transit.model.Stop;

import java.time.Duration;
import java.time.LocalTime;
import java.util.IntSummaryStatistics;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;

/** Stream API only, no loops. */
public class Reports {

    public record Span(LocalTime first, LocalTime last) { }

    public Reports(List<Stop> stops, List<Line> lines, List<Departure> departures) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The number of stops in each district, districts alphabetically. */
    public TreeMap<String, Long> stopsPerDistrict() { throw new UnsupportedOperationException("TODO"); }

    /** The n stops with the most departures, ties broken by name. */
    public List<Stop> busiestStops(int n) { throw new UnsupportedOperationException("TODO"); }

    /** The line's stop names in route order. */
    public List<String> stopNamesOfLine(String line) { throw new UnsupportedOperationException("TODO"); }

    public Set<String> districtsOfType(LineType type) { throw new UnsupportedOperationException("TODO"); }

    /** Line numbers split into tram (true) and the others (false). */
    public Map<Boolean, List<String>> byType() { throw new UnsupportedOperationException("TODO"); }

    /** Ids of transfer stops: those served by at least 2 lines. */
    public Set<String> transferStops() { throw new UnsupportedOperationException("TODO"); }

    /** Ids of stops served by both lines a and b. */
    public Set<String> commonStops(String a, String b) { throw new UnsupportedOperationException("TODO"); }

    /** Ids of stops served by some line, but by no tram. */
    public Set<String> onlyBus() { throw new UnsupportedOperationException("TODO"); }

    /** Statistics (min, max, average, count) of the intervals in minutes between consecutive departures of the line from the stop. */
    public IntSummaryStatistics headwayStats(String line, String stop) { throw new UnsupportedOperationException("TODO"); }

    /** The first departure at or after t. */
    public Optional<Departure> firstAfter(String stop, LocalTime t) { throw new UnsupportedOperationException("TODO"); }

    /** Line number -&gt; the number of its stops, in descending order (ties by number), a LinkedHashMap. */
    public Map<String, Integer> lineLengths() { throw new UnsupportedOperationException("TODO"); }

    /** The earliest and the latest departure in the whole timetable. Collectors.teeing. */
    public Span earliestAndLatest() { throw new UnsupportedOperationException("TODO"); }

    /** The travel time along the line from the first to the terminal stop: hops x LineType.minutesPerHop(). */
    public int totalMinutes(String line) { throw new UnsupportedOperationException("TODO"); }

    /** Stream.iterate(seed, hasNext, next): from, from + step, ... while not after to. */
    public List<LocalTime> timeline(LocalTime from, LocalTime to, Duration step) { throw new UnsupportedOperationException("TODO"); }
}
