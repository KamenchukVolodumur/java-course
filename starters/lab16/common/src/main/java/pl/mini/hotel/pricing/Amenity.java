package pl.mini.hotel.pricing;

import pl.mini.hotel.model.Money;

/** Every constant implements dailyCost() in its own body: WIFI 0, PARKING 30, BREAKFAST 45, SPA 120 PLN. */
public enum Amenity {
    WIFI {
        @Override
        public Money dailyCost() { throw new UnsupportedOperationException("TODO"); }
    },
    PARKING {
        @Override
        public Money dailyCost() { throw new UnsupportedOperationException("TODO"); }
    },
    BREAKFAST {
        @Override
        public Money dailyCost() { throw new UnsupportedOperationException("TODO"); }
    },
    SPA {
        @Override
        public Money dailyCost() { throw new UnsupportedOperationException("TODO"); }
    };

    public abstract Money dailyCost();
}
