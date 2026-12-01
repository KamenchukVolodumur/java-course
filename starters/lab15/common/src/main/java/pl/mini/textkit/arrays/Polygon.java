package pl.mini.textkit.arrays;

/** clone() returns Polygon, throws no checked exception and copies the array (stage 3). */
public class Polygon implements Cloneable {
    private Point[] vertices;

    public Polygon(Point... vertices) {
        throw new UnsupportedOperationException("TODO");
    }

    public Point vertex(int index) {
        throw new UnsupportedOperationException("TODO");
    }

    public int size() {
        throw new UnsupportedOperationException("TODO");
    }

    public void move(int index, Point p) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A covariant return type, no checked exception; the array must be copied. */
    @Override
    public Polygon clone() {
        throw new UnsupportedOperationException("TODO");
    }
}
