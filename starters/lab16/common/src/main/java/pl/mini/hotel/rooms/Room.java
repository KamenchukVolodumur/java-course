package pl.mini.hotel.rooms;

import pl.mini.hotel.model.DateRange;
import pl.mini.hotel.model.Money;
import pl.mini.hotel.pricing.Season;

/** Stage 2. Base nightly prices: SingleRoom 200 PLN, DoubleRoom 320 PLN, FamilyRoom 400 PLN, Suite 750 PLN. */
public sealed abstract class Room permits SingleRoom, DoubleRoom, Suite {

    private final String number;
    private final int capacity;

    /** Validation: number not blank, capacity &gt; 0. */
    protected Room(String number, int capacity) {
        this.number = number;
        this.capacity = capacity;
        // TODO (stage 2): validation
    }

    public String number() { return number; }

    public int capacity() { return capacity; }

    protected abstract Money baseNightlyPrice();

    /** A template method: base price x nights x season multiplier. */
    public final Money priceFor(DateRange range, Season season) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Overridden by subclasses. */
    protected String describeExtras() {
        return "";
    }

    public abstract Room copyWithNumber(String number);
}
