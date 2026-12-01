package pl.mini.hotel.model;

/**
 * A value object (stage 1). Validation in the compact constructor: cents &gt;= 0, currency not null.
 * Different currencies in plus/minus -&gt; IllegalArgumentException.
 */
public record Money(long cents, String currency) {

    public Money {
        // TODO (stage 1): validation
    }

    /** Money.of("12.50", "PLN") via BigDecimal, without double. */
    public static Money of(String amount, String currency) {
        throw new UnsupportedOperationException("TODO");
    }

    public Money plus(Money other) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A result below zero -&gt; IllegalArgumentException. */
    public Money minus(Money other) {
        throw new UnsupportedOperationException("TODO");
    }

    /** HALF_EVEN rounding to a cent. */
    public Money times(double factor) {
        throw new UnsupportedOperationException("TODO");
    }

    /** "12.50 PLN". */
    @Override
    public String toString() {
        throw new UnsupportedOperationException("TODO");
    }
}
