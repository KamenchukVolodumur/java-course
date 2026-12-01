package pl.mini.textkit.arrays;

/**
 * Not a record — write everything by hand (stage 3):
 * toString() -> "(1, 2)", equals via getClass(), hashCode via Objects.hash.
 */
public final class Point {
    private final int x;
    private final int y;

    public Point(int x, int y) {
        this.x = x;
        this.y = y;
    }

    public int x() { return x; }

    public int y() { return y; }

    // TODO (stage 3): toString, equals, hashCode
}
