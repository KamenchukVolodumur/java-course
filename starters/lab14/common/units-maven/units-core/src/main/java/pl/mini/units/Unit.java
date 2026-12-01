package pl.mini.units;

/**
 * Given. For LENGTH and MASS, {@code factor} is the size of the unit in the base unit
 * of its category (meter, kilogram). Temperatures are converted by formulas, so their factor is unused.
 */
public enum Unit {
    METER("m", Category.LENGTH, 1),
    KILOMETER("km", Category.LENGTH, 1000),
    MILE("mi", Category.LENGTH, 1609.344),
    FOOT("ft", Category.LENGTH, 0.3048),
    GRAM("g", Category.MASS, 0.001),
    KILOGRAM("kg", Category.MASS, 1),
    POUND("lb", Category.MASS, 0.45359237),
    CELSIUS("C", Category.TEMPERATURE, 1),
    FAHRENHEIT("F", Category.TEMPERATURE, 1),
    KELVIN("K", Category.TEMPERATURE, 1);

    private final String symbol;
    private final Category category;
    private final double factor;

    Unit(String symbol, Category category, double factor) {
        this.symbol = symbol;
        this.category = category;
        this.factor = factor;
    }

    public String symbol() { return symbol; }

    public Category category() { return category; }

    public double factor() { return factor; }

    /** "km" -> KILOMETER; an unknown symbol -> IllegalArgumentException. */
    public static Unit fromSymbol(String symbol) {
        for (Unit u : values()) if (u.symbol.equals(symbol)) return u;
        throw new IllegalArgumentException("unknown unit: " + symbol);
    }
}
