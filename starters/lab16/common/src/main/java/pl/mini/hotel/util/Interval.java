package pl.mini.hotel.util;

/** [from, to). ❓ Change the bound to T extends Comparable&lt;T&gt; and try Interval&lt;LocalDate&gt;. */
public record Interval<T extends Comparable<? super T>>(T from, T to) {

    public boolean contains(T value) {
        throw new UnsupportedOperationException("TODO");
    }

    public boolean overlaps(Interval<T> other) {
        throw new UnsupportedOperationException("TODO");
    }
}
