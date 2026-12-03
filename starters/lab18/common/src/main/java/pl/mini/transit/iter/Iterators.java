package pl.mini.transit.iter;

import java.time.Duration;
import java.time.LocalTime;
import java.util.Iterator;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Stream;

/** Lazy generators and composition: no collections for "future" elements. */
public final class Iterators {
    private Iterators() { }

    /** Yields first, first + headway, ... while not after last: (06:00, 20 min, 07:00) -&gt; 06:00 06:20 06:40 07:00. */
    public static Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Yields only the elements of src for which p is true. */
    public static <T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Yields f(x) for each element x of src. */
    public static <T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Yields the first n elements of src (fewer if src is shorter) and reads no further from src. */
    public static <T> Iterator<T> take(Iterator<T> src, int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A stream of the elements of it: StreamSupport.stream(it.spliterator(), false). */
    public static <T> Stream<T> stream(Iterable<T> it) {
        throw new UnsupportedOperationException("TODO");
    }
}
