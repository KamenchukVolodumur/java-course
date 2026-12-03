package pl.mini.hotel.model;

/**
 * A value object (stage 1): an amount of money in cents (grosze) and a currency.
 * Validation in the compact constructor: cents &lt; 0 or currency == null -&gt; IllegalArgumentException.
 * Different currencies in plus/minus -&gt; IllegalArgumentException.
 */
public record Money(long cents, String currency) {

    public Money {
        // TODO (stage 1): validation
    }

    /** Creates an amount from a string: Money.of("12.50", "PLN") -&gt; cents = 1250. Via BigDecimal, without double. */
    public static Money of(String amount, String currency) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns a new amount this + other; different currencies -&gt; IllegalArgumentException. */
    public Money plus(Money other) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns a new amount this - other; different currencies or a result below zero -&gt; IllegalArgumentException. */
    public Money minus(Money other) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the amount multiplied by factor, rounded to a cent (HALF_EVEN): Money.of("10.00", "PLN").times(1.35) -&gt; 13.50 PLN. */
    public Money times(double factor) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The amount with two decimal places and the currency: "12.50 PLN". */
    @Override
    public String toString() {
        throw new UnsupportedOperationException("TODO");
    }
}
