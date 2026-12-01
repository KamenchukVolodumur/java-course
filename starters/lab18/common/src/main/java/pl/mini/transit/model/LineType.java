package pl.mini.transit.model;

public enum LineType {
    TRAM(2), BUS(5);

    private final int minutesPerHop;

    LineType(int minutesPerHop) {
        this.minutesPerHop = minutesPerHop;
    }

    /** Travel time between two neighbouring stops of a line of this type (a simplification for the graph). */
    public int minutesPerHop() {
        return minutesPerHop;
    }
}
