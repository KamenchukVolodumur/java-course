package pl.mini.hotel.rooms;

import pl.mini.hotel.model.Money;

public final class SingleRoom extends Room {

    public SingleRoom(String number) {
        super(number, 1);
    }

    @Override
    protected Money baseNightlyPrice() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public SingleRoom copyWithNumber(String number) {
        throw new UnsupportedOperationException("TODO");
    }
}
