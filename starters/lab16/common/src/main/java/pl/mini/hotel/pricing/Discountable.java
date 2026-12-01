package pl.mini.hotel.pricing;

public interface Discountable {

    int discountPercent();

    /** "discount 10%". */
    default String describe() {
        throw new UnsupportedOperationException("TODO");
    }
}
