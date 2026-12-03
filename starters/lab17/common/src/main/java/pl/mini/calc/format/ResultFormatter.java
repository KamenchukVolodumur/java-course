package pl.mini.calc.format;

import java.util.Locale;

public class ResultFormatter {

    private final int precision;

    /** Formats results for people and for machines; precision — the maximum number of digits after the decimal point. */
    public ResultFormatter(int precision) {
        this.precision = precision;
    }

    /** NumberFormat.getInstance(locale): 1,234,567.891 (en-US), 1.234.567,891 (de-DE). */
    public String format(double v, Locale locale) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Locale.ROOT, no grouping: 1234567.891, 4. */
    public String formatMachine(double v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** DecimalFormat("#,##0.00") with the grouping separator ': 1'234'567.89. */
    public String withApostrophes(double v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** "0.###E0": 1.235E6. */
    public String scientific(double v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A percentage in the locale's format: 0.12 -&gt; "12%". getPercentInstance(locale). */
    public String percent(double v, Locale locale) {
        throw new UnsupportedOperationException("TODO");
    }
}
