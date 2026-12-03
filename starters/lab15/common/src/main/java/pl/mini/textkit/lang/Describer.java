package pl.mini.textkit.lang;

import pl.mini.textkit.arrays.Point;

/** Stage 4: all forms of switch, labels. */
public final class Describer {
    private Describer() { }

    public record Cell(int row, int col) { }

    /**
     * A switch expression with patterns: "null", "negative int -5", "int 7", "blank string",
     * "string of length 5", "int array of 3", "point (1, 2)", "other: " + class name.
     */
    public static String describe(Object o) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns the number of days in month ("JAN" ... "DEC", case-insensitive) of year:
     * daysIn("feb", 2024) -&gt; 29. An unknown month -&gt; IllegalArgumentException.
     * An arrow switch with several labels ("APR", "JUN", ...); February is a block with yield.
     */
    public static int daysIn(String month, int year) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns the perks of a level: its own perk plus all perks of the lower levels:
     * 3 -&gt; "gold silver bronze", 2 -&gt; "silver bronze", 1 -&gt; "bronze", anything else -&gt; an exception.
     * A classic switch with fall-through.
     */
    public static String perks(int level) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the position of the first occurrence of target (row by row, left to right); null if not found. A label and break outer. */
    public static Cell find(int[][] m, int target) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the number of rows with no negative number: {{1, 2}, {3, -1}, {0}} -&gt; 2. With continue outer. */
    public static int rowsWithoutNegatives(int[][] m) {
        throw new UnsupportedOperationException("TODO");
    }
}
