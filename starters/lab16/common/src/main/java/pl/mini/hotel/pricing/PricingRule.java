package pl.mini.hotel.pricing;

import pl.mini.hotel.booking.Booking;
import pl.mini.hotel.model.Money;

@FunctionalInterface
public interface PricingRule {

    Money apply(Money price, Booking booking);

    /** First this rule, then next. */
    default PricingRule andThen(PricingRule next) {
        throw new UnsupportedOperationException("TODO");
    }
}
