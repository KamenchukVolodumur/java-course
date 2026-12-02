package pl.mini.flights;

import pl.mini.flights.model.Query;
import pl.mini.flights.provider.FlightProvider;
import pl.mini.flights.provider.SimulatedProvider;

import java.time.LocalDate;
import java.util.List;

public class FlightsDemo {

    static final List<FlightProvider> PROVIDERS = List.of(
            new SimulatedProvider("SkyFast", 200, 0.0, 1),
            new SimulatedProvider("CheapJet", 500, 0.1, 2),
            new SimulatedProvider("EuroAir", 800, 0.2, 3),
            new SimulatedProvider("SlowWings", 1200, 0.1, 4),
            new SimulatedProvider("Flaky", 1500, 0.3, 5));

    public static void main(String[] args) throws Exception {
        Query q = new Query("WAW", "LIS", LocalDate.now().plusDays(30));
        System.out.println("searching " + q + " in " + PROVIDERS.size() + " providers");
        // TODO: run every stage on PROVIDERS and q, including the thread-state and race demonstrations
    }
}
