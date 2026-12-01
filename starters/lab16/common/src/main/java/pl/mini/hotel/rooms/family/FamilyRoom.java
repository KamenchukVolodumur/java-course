package pl.mini.hotel.rooms.family;

import pl.mini.hotel.model.Money;
import pl.mini.hotel.rooms.DoubleRoom;

/** Another package on purpose: the protected experiments of stage 2. */
public class FamilyRoom extends DoubleRoom {

    public FamilyRoom(String number) {
        super(number, 4);
    }

    @Override
    protected Money baseNightlyPrice() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public FamilyRoom copyWithNumber(String number) {
        throw new UnsupportedOperationException("TODO");
    }
}
