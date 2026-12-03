package pl.mini.hotel.pricing;

import pl.mini.hotel.booking.Booking;
import pl.mini.hotel.model.Money;

@FunctionalInterface
public interface PricingRule {

    /** Returns the price after this rule is applied to the booking. */
    Money apply(Money price, Booking booking);

    /** A rule that applies this rule first and then next to the already changed price. */
    default PricingRule andThen(PricingRule next) {
        throw new UnsupportedOperationException("TODO");
    }
}
