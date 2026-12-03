package pl.mini.hotel.util;

import java.util.Collection;

public final class Generics {
    private Generics() { }

    /** Returns the largest element: max(List.of(3, 9, 4)) -&gt; 9; an empty collection -&gt; NoSuchElementException. */
    public static <T extends Comparable<? super T>> T max(Collection<? extends T> items) {
        throw new UnsupportedOperationException("TODO");
    }

    /** PECS: adds all elements of src to dst. */
    public static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src) {
        throw new UnsupportedOperationException("TODO");
    }
}
