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

    /** An arrow switch with several labels ("APR", "JUN", ...); February is a block with yield; case-insensitive. */
    public static int daysIn(String month, int year) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A classic switch with fall-through: 3 -> "gold silver bronze", 2 -> "silver bronze", 1 -> "bronze". */
    public static String perks(int level) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A search with a label and break outer; null if not found. */
    public static Cell find(int[][] m, int target) {
        throw new UnsupportedOperationException("TODO");
    }

    /** With continue outer. */
    public static int rowsWithoutNegatives(int[][] m) {
        throw new UnsupportedOperationException("TODO");
    }
}
