package pl.mini.flights.provider;

import pl.mini.flights.model.Currency;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** Given. An asynchronous "remote" exchange rate service with fixed rates and a 50 ms delay. */
public class RateService {

    private static final Map<Currency, BigDecimal> TO_PLN = Map.of(
            Currency.PLN, BigDecimal.ONE, Currency.EUR, new BigDecimal("4.30"), Currency.USD, new BigDecimal("4.00"));

    public CompletableFuture<BigDecimal> rate(Currency from, Currency to) {
        return CompletableFuture.supplyAsync(() -> TO_PLN.get(from).divide(TO_PLN.get(to), 6, RoundingMode.HALF_UP),
                CompletableFuture.delayedExecutor(50, TimeUnit.MILLISECONDS));
    }
}
