package pl.mini.hotel.pricing;

import pl.mini.hotel.model.Money;

public interface Billable {

    Money total();

    /** "total " + total(): "total 810.00 PLN" (through a private formatting helper). */
    default String describe() {
        throw new UnsupportedOperationException("TODO");
    }

    /** A Billable whose total() is money. */
    static Billable of(Money money) {
        throw new UnsupportedOperationException("TODO");
    }
}
