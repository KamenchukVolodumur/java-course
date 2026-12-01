package pl.mini.hotel.util;

import java.util.Collection;

public final class Generics {
    private Generics() { }

    /** An empty collection -&gt; NoSuchElementException. */
    public static <T extends Comparable<? super T>> T max(Collection<? extends T> items) {
        throw new UnsupportedOperationException("TODO");
    }

    /** PECS: moves all elements of src into dst. */
    public static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src) {
        throw new UnsupportedOperationException("TODO");
    }
}
