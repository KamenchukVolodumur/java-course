package pl.mini.hotel.util;

public interface Identifiable<ID extends Comparable<ID>> {
    ID id();
}
