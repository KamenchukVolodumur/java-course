package pl.mini.flights.provider;

import pl.mini.flights.model.Offer;
import pl.mini.flights.model.Query;

import java.util.List;

public interface FlightProvider {

    String name();

    /** Slow; may fail with a RuntimeException; responds to interruption. */
    List<Offer> search(Query q) throws InterruptedException;
}
