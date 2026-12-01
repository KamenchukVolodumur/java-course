package pl.mini.airport.signals;

import java.util.List;

public final class FlightPhases {
    private FlightPhases() { }

    public static final List<String> PHASES = List.of("BOARDING", "TAXI", "TAKEOFF", "CRUISE");

    /**
     * A Phaser: passengers register dynamically, leaveEarly of them call arriveAndDeregister in BOARDING.
     * onAdvance records the names of the finished phases and terminates the phaser after CRUISE. Returns those names.
     */
    public static List<String> fly(int passengers, int leaveEarly) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
