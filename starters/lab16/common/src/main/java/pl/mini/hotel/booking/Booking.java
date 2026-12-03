package pl.mini.hotel.booking;

import pl.mini.hotel.model.DateRange;
import pl.mini.hotel.model.Guest;
import pl.mini.hotel.model.Money;
import pl.mini.hotel.pricing.Billable;
import pl.mini.hotel.pricing.Discountable;
import pl.mini.hotel.rooms.Room;

/** Resolves the describe() conflict by combining Billable.super.describe() and Discountable.super.describe(). */
public class Booking implements Billable, Discountable {

    private final Guest guest;
    private final Room room;
    private final DateRange range;
    private final int discountPercent;

    public Booking(Guest guest, Room room, DateRange range, int discountPercent) {
        this.guest = guest;
        this.room = room;
        this.range = range;
        this.discountPercent = discountPercent;
    }

    public Guest guest() { return guest; }

    public Room room() { return room; }

    public DateRange range() { return range; }

    @Override
    public int discountPercent() { return discountPercent; }

    /**
     * The room price for the range (the season of the arrival day) minus the discount:
     * a SingleRoom, 3 nights in July, 10% off -&gt; 729.00 PLN.
     */
    @Override
    public Money total() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Both parts: "total 729.00 PLN; discount 10%". */
    @Override
    public String describe() {
        throw new UnsupportedOperationException("TODO");
    }
}
