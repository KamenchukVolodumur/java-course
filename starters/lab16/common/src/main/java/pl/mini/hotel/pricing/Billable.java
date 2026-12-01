package pl.mini.hotel.pricing;

import pl.mini.hotel.model.Money;

public interface Billable {

    Money total();

    /** "total 810.00 PLN" (through a private formatting helper). */
    default String describe() {
        throw new UnsupportedOperationException("TODO");
    }

    static Billable of(Money money) {
        throw new UnsupportedOperationException("TODO");
    }
}
