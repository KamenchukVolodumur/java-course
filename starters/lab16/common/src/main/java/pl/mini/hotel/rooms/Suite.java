package pl.mini.hotel.rooms;

import pl.mini.hotel.model.Money;

public final class Suite extends Room {

    private final boolean butler;

    public Suite(String number, boolean butler) {
        super(number, 4);
        this.butler = butler;
    }

    public boolean hasButler() {
        return butler;
    }

    @Override
    protected Money baseNightlyPrice() {
        throw new UnsupportedOperationException("TODO");
    }

    /** A covariant return type. */
    @Override
    public Suite copyWithNumber(String number) {
        throw new UnsupportedOperationException("TODO");
    }
}
