package pl.mini.hotel.util;

/** [from, to); must work with LocalDate, hence Comparable&lt;? super T&gt;. */
public record Interval<T extends Comparable<? super T>>(T from, T to) {

    /** True if from &lt;= value &lt; to. */
    public boolean contains(T value) {
        throw new UnsupportedOperationException("TODO");
    }

    /** True if the ranges share a part; touching ends does not count. */
    public boolean overlaps(Interval<T> other) {
        throw new UnsupportedOperationException("TODO");
    }
}
