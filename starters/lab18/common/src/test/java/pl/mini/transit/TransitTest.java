package pl.mini.transit;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import pl.mini.transit.iter.Iterators;
import pl.mini.transit.iter.Route;
import pl.mini.transit.model.*;
import pl.mini.transit.network.Network;
import pl.mini.transit.network.PathFinder;
import pl.mini.transit.network.RecentSearches;
import pl.mini.transit.network.Timetable;
import pl.mini.transit.report.Reports;

import java.time.Duration;
import java.time.LocalTime;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

/** The tests use their own small network (the same as the sample CSVs), so your data files may differ. */
class TransitTest {

    static final List<Stop> STOPS = List.of(
            new Stop("S01", "Central Station", "Center"), new Stop("S02", "Market Square", "Center"),
            new Stop("S03", "Old Bridge", "Old Town"), new Stop("S04", "Castle", "Old Town"),
            new Stop("S05", "City Park", "North"), new Stop("S06", "Lake Shore", "Lakeside"),
            new Stop("S07", "Airport", "South"), new Stop("S08", "Stadium", "South"),
            new Stop("S09", "Depot", "Center"));

    static final List<Line> LINES = List.of(
            new Line("T1", LineType.TRAM, List.of("S01", "S02", "S03", "S04")),
            new Line("T2", LineType.TRAM, List.of("S01", "S05", "S07")),
            new Line("B1", LineType.BUS, List.of("S01", "S07")),
            new Line("B2", LineType.BUS, List.of("S02", "S05", "S06", "S08")),
            new Line("B3", LineType.BUS, List.of("S04", "S08")));

    static final List<Departure> DEPARTURES = List.of(
            dep("T1", "S01", "06:00"), dep("T1", "S01", "06:15"), dep("T1", "S01", "06:30"),
            dep("T1", "S02", "06:02"), dep("T1", "S02", "06:17"),
            dep("T2", "S01", "06:05"), dep("T2", "S01", "06:25"), dep("T2", "S01", "23:50"),
            dep("B1", "S01", "06:10"), dep("B2", "S02", "07:00"),
            dep("B2", "S05", "07:05"), dep("B2", "S05", "07:35"), dep("B2", "S05", "08:05"));

    static Departure dep(String line, String stop, String time) {
        return new Departure(line, stop, LocalTime.parse(time));
    }

    static final Map<String, Stop> BY_ID = STOPS.stream().collect(Collectors.toMap(Stop::id, Function.identity()));

    static List<String> ids(Iterator<Stop> it) {
        List<String> out = new ArrayList<>();
        it.forEachRemaining(s -> out.add(s.id()));
        return out;
    }

    static <T> List<T> list(Iterator<T> it) {
        List<T> out = new ArrayList<>();
        it.forEachRemaining(out::add);
        return out;
    }

    static LocalTime t(String s) { return LocalTime.parse(s); }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void routeIteratesAndIsFailFast() {
        Route r = new Route(LINES.get(0), BY_ID);
        assertEquals(List.of("S01", "S02", "S03", "S04"), ids(r.iterator()));
        assertEquals(4, r.size());
        Iterator<Stop> it = r.iterator();
        it.next();
        r.insertAfter("S02", new Stop("S02-X", "Technical", "Center"));
        assertThrows(ConcurrentModificationException.class, it::next);
        assertEquals(List.of("S01", "S02", "S02-X", "S03", "S04"), ids(r.iterator()));
        Iterator<Stop> done = new Route(LINES.get(2), BY_ID).iterator();
        done.next();
        done.next();
        assertFalse(done.hasNext());
        assertThrows(NoSuchElementException.class, done::next);
    }

    @Test
    @Tag("stage1")
    void roundTripIsAStateMachine() {
        assertEquals(List.of("S01", "S02", "S03", "S04", "S03", "S02", "S01"), ids(new Route(LINES.get(0), BY_ID).roundTrip()));
        assertEquals(List.of("S01", "S07", "S01"), ids(new Route(LINES.get(2), BY_ID).roundTrip()));
        Route single = new Route(new Line("X", LineType.BUS, List.of("S09")), BY_ID);
        assertEquals(List.of("S09"), ids(single.roundTrip()));
    }

    @Test
    @Tag("stage1")
    void lazyIterators() {
        assertEquals(List.of(t("06:00"), t("06:20"), t("06:40"), t("07:00")),
                list(Iterators.schedule(t("06:00"), Duration.ofMinutes(20), t("07:00"))));
        AtomicInteger calls = new AtomicInteger();
        Iterator<String> labels = Iterators.map(Iterators.schedule(t("05:00"), Duration.ofMinutes(1), t("23:00")),
                time -> { calls.incrementAndGet(); return time.toString(); });
        assertEquals(List.of("05:00", "05:01", "05:02"), list(Iterators.take(labels, 3)));
        assertEquals(3, calls.get(), "map must run only for the taken elements");
        Iterator<LocalTime> odd = Iterators.filter(Iterators.schedule(t("06:00"), Duration.ofMinutes(15), t("07:00")),
                time -> time.getMinute() % 30 != 0);
        assertEquals(List.of(t("06:15"), t("06:45")), list(odd));
        assertEquals(4, Iterators.stream(new Route(LINES.get(0), BY_ID)).count());
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void network() {
        Network n = new Network(STOPS, LINES);
        assertEquals("Castle", n.stop("S04").orElseThrow().name());
        assertTrue(n.stop("S99").isEmpty());
        assertEquals(List.of("B1", "T1", "T2"), List.copyOf(n.linesAt("S01")));
        assertEquals(Set.of(new Connection("S02", "T1", 2), new Connection("S05", "T2", 2), new Connection("S07", "B1", 5)),
                Set.copyOf(n.connections("S01")));
        assertEquals(Set.of(new Connection("S03", "T1", 2), new Connection("S08", "B3", 5)), Set.copyOf(n.connections("S04")));
        assertEquals(List.of("T1", "T2"), n.linesOfType(LineType.TRAM).stream().map(Line::number).toList());
    }

    @Test
    @Tag("stage2")
    void viewsAndCopies() {
        Network n = new Network(STOPS, LINES);
        List<Line> view = n.lines();
        List<Line> copy = n.snapshot();
        n.addLine(new Line("B4", LineType.BUS, List.of("S09", "S01")));
        assertEquals(6, view.size());
        assertEquals(5, copy.size());
        assertThrows(UnsupportedOperationException.class, () -> view.add(LINES.get(0)));
        assertTrue(n.linesAt("S09").contains("B4"));
    }

    @Test
    @Tag("stage2")
    void timetable() {
        Timetable tt = new Timetable(DEPARTURES);
        assertEquals(List.of(t("06:15"), t("06:25"), t("06:30")),
                tt.next("S01", t("06:12"), 3).stream().map(Departure::time).toList());
        assertEquals(List.of(t("06:15")), tt.next("S01", t("06:15"), 1).stream().map(Departure::time).toList(), "starting at from");
        assertEquals(List.of(dep("T2", "S01", "23:50"), dep("T1", "S01", "06:00"), dep("T2", "S01", "06:05")),
                tt.next("S01", t("23:00"), 3), "continues from the start of the day");
        assertEquals(dep("T2", "S01", "06:05"), tt.lastBefore("S01", t("06:10")).orElseThrow());
        assertTrue(tt.lastBefore("S01", t("05:00")).isEmpty());
    }

    @Test
    @Tag("stage2")
    void pathFinder() {
        PathFinder pf = new PathFinder(new Network(STOPS, LINES));
        assertEquals(List.of("S01", "S07"), pf.fewestStops("S01", "S07"));
        assertEquals(List.of("S01", "S05", "S07"), pf.fastest("S01", "S07"));
        assertEquals(List.of("S03", "S04", "S08"), pf.fastest("S03", "S08"));
        assertEquals(List.of("S06"), pf.fewestStops("S06", "S06"));
        assertEquals(List.of(), pf.fewestStops("S01", "S09"));
        assertEquals(List.of(), pf.fastest("S01", "S09"));
    }

    @Test
    @Tag("stage2")
    void recentSearches() {
        RecentSearches r = new RecentSearches();
        for (String q : List.of("a", "b", "c", "d", "e")) r.add(q, List.of());
        r.add("b", List.of());
        r.add("f", List.of());
        assertEquals(List.of("f", "b", "e", "d", "c"), r.newestFirst());
    }

    // ===== STAGE 3 =====

    private final Reports reports = new Reports(STOPS, LINES, DEPARTURES);

    @Test
    @Tag("stage3")
    void groupingReports() {
        assertEquals(new TreeMap<>(Map.of("Center", 3L, "Lakeside", 1L, "North", 1L, "Old Town", 2L, "South", 2L)),
                reports.stopsPerDistrict());
        assertEquals(List.of("Central Station", "City Park", "Market Square"),
                reports.busiestStops(3).stream().map(Stop::name).toList());
        assertEquals(List.of("Central Station", "City Park", "Airport"), reports.stopNamesOfLine("T2"));
        assertEquals(Set.of("Center", "North", "Old Town", "South"), reports.districtsOfType(LineType.TRAM));
        assertEquals(Map.of(true, List.of("T1", "T2"), false, List.of("B1", "B2", "B3")), reports.byType());
    }

    @Test
    @Tag("stage3")
    void setReports() {
        assertEquals(Set.of("S01", "S02", "S04", "S05", "S07", "S08"), reports.transferStops());
        assertEquals(Set.of("S02"), reports.commonStops("T1", "B2"));
        assertEquals(Set.of("S06", "S08"), reports.onlyBus());
    }

    @Test
    @Tag("stage3")
    void timeReports() {
        IntSummaryStatistics h = reports.headwayStats("T1", "S01");
        assertEquals(2, h.getCount());
        assertEquals(15, h.getMin());
        assertEquals(15, h.getMax());
        assertEquals(dep("T1", "S01", "06:15"), reports.firstAfter("S01", t("06:12")).orElseThrow());
        assertTrue(reports.firstAfter("S01", t("23:51")).isEmpty());
        assertEquals(new Reports.Span(t("06:00"), t("23:50")), reports.earliestAndLatest());
        assertEquals(List.of(t("06:00"), t("06:10"), t("06:20"), t("06:30")),
                reports.timeline(t("06:00"), t("06:30"), Duration.ofMinutes(10)));
    }

    @Test
    @Tag("stage3")
    void lengthReports() {
        assertEquals(List.of("B2", "T1", "T2", "B1", "B3"), List.copyOf(reports.lineLengths().keySet()));
        assertEquals(4, reports.lineLengths().get("T1"));
        assertEquals(6, reports.totalMinutes("T1"));
        assertEquals(15, reports.totalMinutes("B2"));
    }
}
