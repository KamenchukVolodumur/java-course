package pl.mini.units;

public final class Converter {
    private Converter() { }

    /**
     * Converts {@code value} from one unit to another of the same category:
     * convert(5, KILOMETER, MILE) -&gt; 3.107..., convert(100, CELSIUS, FAHRENHEIT) -&gt; 212.0.
     * Different categories -> IllegalArgumentException.
     */
    public static double convert(double value, Unit from, Unit to) {
        throw new UnsupportedOperationException("TODO");
    }
}
