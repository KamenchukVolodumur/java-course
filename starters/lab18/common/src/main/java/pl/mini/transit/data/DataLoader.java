package pl.mini.transit.data;

import pl.mini.transit.model.Departure;
import pl.mini.transit.model.Line;
import pl.mini.transit.model.LineType;
import pl.mini.transit.model.Stop;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import java.util.function.Function;

/** Given. Reads stops.csv, lines.csv and departures.csv from the resources (";" separated, with a header). */
public final class DataLoader {
    private DataLoader() { }

    public static List<Stop> stops() {
        return read("/stops.csv", p -> new Stop(p[0], p[1], p[2]));
    }

    public static List<Line> lines() {
        return read("/lines.csv", p -> new Line(p[0], LineType.valueOf(p[1]), Arrays.asList(p[2].split(","))));
    }

    public static List<Departure> departures() {
        return read("/departures.csv", p -> new Departure(p[0], p[1], LocalTime.parse(p[2])));
    }

    private static <T> List<T> read(String resource, Function<String[], T> mapper) {
        InputStream in = DataLoader.class.getResourceAsStream(resource);
        if (in == null) throw new IllegalStateException("no resource " + resource);
        try (var reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            return reader.lines().skip(1).filter(l -> !l.isBlank()).map(l -> mapper.apply(l.split(";"))).toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
