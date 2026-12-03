package pl.mini.hotel.util;

import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;

public class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>> {

    /** Stores the item; a second save with the same id replaces the element. */
    public void save(T item) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The element with this id, or Optional.empty(). */
    public Optional<T> findById(ID id) {
        throw new UnsupportedOperationException("TODO");
    }

    /** All elements that match filter. */
    public List<T> findAll(Predicate<? super T> filter) {
        throw new UnsupportedOperationException("TODO");
    }

    /** All elements by ascending id. */
    public List<T> sorted() {
        throw new UnsupportedOperationException("TODO");
    }
}
