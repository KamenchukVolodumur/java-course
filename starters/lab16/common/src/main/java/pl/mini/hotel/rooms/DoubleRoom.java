package pl.mini.hotel.rooms;

import pl.mini.hotel.model.Money;

public non-sealed class DoubleRoom extends Room {

    public DoubleRoom(String number) {
        this(number, 2);
    }

    protected DoubleRoom(String number, int capacity) {
        super(number, capacity);
    }

    @Override
    protected Money baseNightlyPrice() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public DoubleRoom copyWithNumber(String number) {
        throw new UnsupportedOperationException("TODO");
    }
}
