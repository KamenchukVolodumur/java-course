package pl.mini.hotel.booking;

import pl.mini.hotel.model.DateRange;
import pl.mini.hotel.model.Guest;
import pl.mini.hotel.pricing.Season;
import pl.mini.hotel.rooms.Room;

import java.util.List;
import java.util.Map;

/** Stage 4: four kinds of nested classes. */
public class Hotel {

    private final String name;

    public Hotel(String name) {
        this.name = name;
    }

    /** A static nested record: needs no Hotel instance. */
    public record Floor(int number, List<Room> rooms) { }

    /** An inner class: toString uses Hotel.this.name. */
    public class Reservation {
        // TODO (stage 4): guest, room, range; toString -&gt; "Grand: 101 for Ann Smith 2025-07-01..2025-07-04"
    }

    public void addRoom(Room room) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Books the room for the guest and returns the reservation. An unknown room -&gt; IllegalArgumentException;
     * the room is taken for an overlapping range -&gt; IllegalStateException.
     */
    public Reservation book(Guest guest, String roomNumber, DateRange range) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The rooms free for the range with capacity &gt;= guests, cheapest first (a local class Candidate
     * implements Comparable&lt;Candidate&gt; and captures {@code range}).
     */
    public List<Room> findAvailable(DateRange range, int guests) {
        throw new UnsupportedOperationException("TODO");
    }

    /** How many reservations fall in each season (by the arrival day); an EnumMap. */
    public Map<Season, Integer> occupancy() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Floors by the first digit of the room number, rooms sorted by number. */
    public List<Floor> floors() {
        throw new UnsupportedOperationException("TODO");
    }
}
