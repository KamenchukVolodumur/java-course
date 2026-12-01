package pl.mini.flights.provider;

import pl.mini.flights.model.Currency;
import pl.mini.flights.model.Offer;
import pl.mini.flights.model.Query;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/** Given. Responds in latencyMs .. 1.5 * latencyMs and fails with probability failureRate. */
public final class SimulatedProvider implements FlightProvider {
    private final String name;
    private final long latencyMs;
    private final double failureRate;
    private final Random random;

    public SimulatedProvider(String name, long latencyMs, double failureRate, long seed) {
        this.name = name;
        this.latencyMs = latencyMs;
        this.failureRate = failureRate;
        this.random = new Random(seed);
    }

    @Override
    public String name() {
        return name;
    }

    @Override
    public List<Offer> search(Query q) throws InterruptedException {
        long delay;
        double roll;
        synchronized (random) {
            delay = latencyMs + random.nextInt((int) Math.max(1, latencyMs / 2));
            roll = random.nextDouble();
        }
        Thread.sleep(delay);
        if (roll < failureRate) throw new IllegalStateException(name + " is down");
        return generateOffers(q);
    }

    private List<Offer> generateOffers(Query q) {
        synchronized (random) {
            int n = 3 + random.nextInt(6);
            Currency[] currencies = Currency.values();
            List<Offer> offers = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                offers.add(new Offer(name, q.from() + "-" + q.to() + "-" + (100 + random.nextInt(900)),
                        BigDecimal.valueOf(15_000 + random.nextInt(150_000), 2),
                        currencies[random.nextInt(currencies.length)], 1 + random.nextInt(50)));
            }
            return offers;
        }
    }
}
