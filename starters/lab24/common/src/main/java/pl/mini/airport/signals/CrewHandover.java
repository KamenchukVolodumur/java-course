package pl.mini.airport.signals;

public final class CrewHandover {
    private CrewHandover() { }

    public record Logbook(String crew, String notes) { }

    /** Two threads exchange logbooks through an Exchanger; returns {what the outgoing crew got, what the incoming crew got}. */
    public static Logbook[] handover(Logbook outgoing, Logbook incoming) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
