package pl.mini.units;

public final class Converter {
    private Converter() { }

    /**
     * Converts {@code value} from one unit to another of the same category.
     * Different categories -> IllegalArgumentException.
     */
    public static double convert(double value, Unit from, Unit to) {
        throw new UnsupportedOperationException("TODO");
    }
}
