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

    /** first, first + headway, ... while not after last. */
    public static Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last) {
        throw new UnsupportedOperationException("TODO");
    }

    public static <T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p) {
        throw new UnsupportedOperationException("TODO");
    }

    public static <T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f) {
        throw new UnsupportedOperationException("TODO");
    }

    public static <T> Iterator<T> take(Iterator<T> src, int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** StreamSupport.stream(it.spliterator(), false). */
    public static <T> Stream<T> stream(Iterable<T> it) {
        throw new UnsupportedOperationException("TODO");
    }
}
