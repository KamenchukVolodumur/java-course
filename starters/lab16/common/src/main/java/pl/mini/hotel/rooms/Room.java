package pl.mini.hotel.rooms;

import pl.mini.hotel.model.DateRange;
import pl.mini.hotel.model.Money;
import pl.mini.hotel.pricing.Season;

/** Stage 2. Base nightly prices: SingleRoom 200 PLN, DoubleRoom 320 PLN, FamilyRoom 400 PLN, Suite 750 PLN. */
public sealed abstract class Room permits SingleRoom, DoubleRoom, Suite {

    private final String number;
    private final int capacity;

    /** A blank number or capacity &lt;= 0 -&gt; IllegalArgumentException. */
    protected Room(String number, int capacity) {
        this.number = number;
        this.capacity = capacity;
        // TODO (stage 2): validation
    }

    public String number() { return number; }

    public int capacity() { return capacity; }

    /** The nightly price of this room type. */
    protected abstract Money baseNightlyPrice();

    /**
     * The price of the stay: base price x number of nights x season multiplier (a template method).
     * A DoubleRoom for 2 nights in HIGH -&gt; 320 x 2 x 1.35 = 864.00 PLN.
     */
    public final Money priceFor(DateRange range, Season season) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Overridden by subclasses. */
    protected String describeExtras() {
        return "";
    }

    /** A copy of this room of the same type with the same parameters but a different room number. */
    public abstract Room copyWithNumber(String number);
}
