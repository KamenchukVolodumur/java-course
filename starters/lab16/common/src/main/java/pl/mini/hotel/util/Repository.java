package pl.mini.hotel.util;

import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;

public class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>> {

    /** A second save with the same id replaces the element. */
    public void save(T item) {
        throw new UnsupportedOperationException("TODO");
    }

    public Optional<T> findById(ID id) {
        throw new UnsupportedOperationException("TODO");
    }

    public List<T> findAll(Predicate<? super T> filter) {
        throw new UnsupportedOperationException("TODO");
    }

    /** By id. */
    public List<T> sorted() {
        throw new UnsupportedOperationException("TODO");
    }
}
