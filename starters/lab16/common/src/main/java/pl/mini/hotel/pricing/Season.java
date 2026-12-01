package pl.mini.hotel.pricing;

import java.time.LocalDate;

public enum Season {
    LOW(0.8), MID(1.0), HIGH(1.35);

    private final double multiplier;

    Season(double multiplier) {
        this.multiplier = multiplier;
    }

    public double multiplier() {
        return multiplier;
    }

    /** June–August and 20.12–10.01 are HIGH, November and March are LOW, the rest MID. */
    public static Season of(LocalDate date) {
        throw new UnsupportedOperationException("TODO");
    }
}
