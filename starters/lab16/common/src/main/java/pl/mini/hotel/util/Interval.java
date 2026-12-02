package pl.mini.hotel.util;

/** [from, to); must work with LocalDate, hence Comparable&lt;? super T&gt;. */
public record Interval<T extends Comparable<? super T>>(T from, T to) {

    public boolean contains(T value) {
        throw new UnsupportedOperationException("TODO");
    }

    public boolean overlaps(Interval<T> other) {
        throw new UnsupportedOperationException("TODO");
    }
}
