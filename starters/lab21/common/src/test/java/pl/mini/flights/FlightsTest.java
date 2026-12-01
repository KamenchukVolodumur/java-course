package pl.mini.flights;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import pl.mini.flights.async.AsyncSearch;
import pl.mini.flights.async.EventLoop;
import pl.mini.flights.executors.ExecutorSearch;
import pl.mini.flights.model.Currency;
import pl.mini.flights.model.Offer;
import pl.mini.flights.model.Query;
import pl.mini.flights.parallel.MinPriceTask;
import pl.mini.flights.provider.FlightProvider;
import pl.mini.flights.provider.RateService;
import pl.mini.flights.stream.Pipeline;
import pl.mini.flights.stream.PrintingSubscriber;
import pl.mini.flights.threads.Spinner;
import pl.mini.flights.threads.ThreadedSearch;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

/** Deterministic providers instead of SimulatedProvider: fixed latency, fixed prices, optional failure. */
@Timeout(20)
class FlightsTest {

    static final Query Q = new Query("WAW", "LIS", LocalDate.of(2025, 7, 1));

    static final class FixedProvider implements FlightProvider {
        final String name;
        final long latencyMs;
        final boolean fails;
        final Currency currency;
        final int[] prices;
        volatile boolean interrupted;

        FixedProvider(String name, long latencyMs, boolean fails, Currency currency, int... prices) {
            this.name = name; this.latencyMs = latencyMs; this.fails = fails; this.currency = currency; this.prices = prices;
        }

        @Override public String name() { return name; }

        @Override
        public List<Offer> search(Query q) throws InterruptedException {
            try {
                Thread.sleep(latencyMs);
            } catch (InterruptedException e) {
                interrupted = true;
                throw e;
            }
            if (fails) throw new IllegalStateException(name + " is down");
            List<Offer> out = new ArrayList<>();
            for (int i = 0; i < prices.length; i++)
                out.add(new Offer(name, name + "-" + i, BigDecimal.valueOf(prices[i]), currency, 10));
            return out;
        }
    }

    static List<Integer> prices(List<Offer> offers) {
        return offers.stream().map(o -> o.price().intValue()).toList();
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void threadedSearchCollectsTheFastAndInterruptsTheSlow() throws InterruptedException {
        FixedProvider fast = new FixedProvider("fast", 50, false, Currency.PLN, 300, 100, 200);
        FixedProvider broken = new FixedProvider("broken", 50, true, Currency.PLN, 1);
        FixedProvider slow = new FixedProvider("slow", 10_000, false, Currency.PLN, 5);
        long t0 = System.nanoTime();
        List<Offer> offers = new ThreadedSearch(List.of(fast, broken, slow)).search(Q, Duration.ofMillis(800));
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assertEquals(List.of(100, 200, 300), prices(offers).stream().sorted().toList());
        assertTrue(ms < 3_000, "took " + ms + " ms");
        assertTrue(slow.interrupted, "the late provider must be interrupted");
    }

    @Test
    @Tag("stage1")
    void spinnerIsADaemon() throws InterruptedException {
        Spinner s = new Spinner();
        Thread t = s.start();
        assertTrue(t.isDaemon());
        assertTrue(t.isAlive());
        s.stop();
        assertFalse(t.isAlive());
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void invokeAllWithTimeout() throws InterruptedException {
        FixedProvider fast = new FixedProvider("fast", 50, false, Currency.PLN, 300, 100);
        FixedProvider broken = new FixedProvider("broken", 50, true, Currency.PLN, 1);
        FixedProvider slow = new FixedProvider("slow", 10_000, false, Currency.PLN, 5);
        try (ExecutorSearch s = new ExecutorSearch(List.of(fast, broken, slow), 3)) {
            List<Offer> offers = s.searchAll(Q, Duration.ofMillis(800));
            assertEquals(List.of(100, 300), prices(offers).stream().sorted().toList());
        }
        Thread.sleep(200);
        assertTrue(slow.interrupted, "invokeAll cancels the tasks that did not finish in time");
    }

    @Test
    @Tag("stage2")
    void invokeAnyReturnsTheFirstSuccess() throws Exception {
        FixedProvider broken = new FixedProvider("broken", 20, true, Currency.PLN, 1);
        FixedProvider fast = new FixedProvider("fast", 150, false, Currency.PLN, 7);
        FixedProvider slow = new FixedProvider("slow", 5_000, false, Currency.PLN, 9);
        try (ExecutorSearch s = new ExecutorSearch(List.of(broken, fast, slow), 3)) {
            assertEquals(List.of(7), prices(s.searchFastest(Q)));
        }
    }

    @Test
    @Tag("stage2")
    void shutdownGracefully() {
        ExecutorService idle = Executors.newFixedThreadPool(2);
        assertTrue(ExecutorSearch.shutdownGracefully(idle, Duration.ofSeconds(1)));
        assertTrue(idle.isTerminated());
        ExecutorService busy = Executors.newSingleThreadExecutor();
        busy.submit(() -> { Thread.sleep(10_000); return null; });
        long t0 = System.nanoTime();
        assertTrue(ExecutorSearch.shutdownGracefully(busy, Duration.ofMillis(200)), "shutdownNow interrupts the sleeping task");
        assertTrue((System.nanoTime() - t0) / 1_000_000 < 2_000);
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void asyncSearchSortsAndSurvivesTimeoutsAndFailures() throws Exception {
        ExecutorService io = Executors.newFixedThreadPool(4);
        try {
            List<FlightProvider> ps = List.of(
                    new FixedProvider("fast", 50, false, Currency.PLN, 300, 100),
                    new FixedProvider("euro", 100, false, Currency.EUR, 50),
                    new FixedProvider("broken", 50, true, Currency.PLN, 1),
                    new FixedProvider("slow", 5_000, false, Currency.PLN, 5));
            AsyncSearch s = new AsyncSearch(ps, new RateService(), io);
            long t0 = System.nanoTime();
            List<Offer> offers = s.search(Q).get(4, TimeUnit.SECONDS);
            assertTrue((System.nanoTime() - t0) / 1_000_000 < 2_500, "a 1 s timeout per provider");
            assertEquals(List.of(50, 100, 300), prices(offers));

            List<Offer> pln = s.searchInPln(Q).get(4, TimeUnit.SECONDS);
            assertTrue(pln.stream().allMatch(o -> o.currency() == Currency.PLN));
            assertEquals(List.of(100, 215, 300), prices(pln));
            assertEquals(0, new BigDecimal("215.00").compareTo(pln.get(1).price()));
        } finally {
            io.shutdownNow();
        }
    }

    @Test
    @Tag("stage3")
    void eventLoopRunsTasksInOrderOnItsThread() throws InterruptedException {
        List<String> log = Collections.synchronizedList(new ArrayList<>());
        try (EventLoop loop = new EventLoop("ui")) {
            for (int i = 0; i < 5; i++) {
                int n = i;
                loop.post(() -> log.add(Thread.currentThread().getName() + ":" + n));
            }
            CompletableFuture.supplyAsync(() -> 42).thenAcceptAsync(v -> log.add(Thread.currentThread().getName() + ":" + v), loop).join();
        }
        assertEquals(List.of("ui:0", "ui:1", "ui:2", "ui:3", "ui:4", "ui:42"), log);
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void forkJoinFindsTheMinimum() {
        Random r = new Random(7);
        Offer[] offers = IntStream.range(0, 100_000)
                .mapToObj(i -> new Offer("p", "f" + i, BigDecimal.valueOf(100 + r.nextInt(1_000_000), 2), Currency.PLN, 1))
                .toArray(Offer[]::new);
        Offer expected = Arrays.stream(offers).min(Comparator.comparing(Offer::price)).orElseThrow();
        assertEquals(expected, ForkJoinPool.commonPool().invoke(new MinPriceTask(offers, 0, offers.length)));
        assertEquals(offers[3], new MinPriceTask(offers, 3, 4).invoke());
    }

    @Test
    @Tag("stage4")
    void producerConsumerProcessesEveryOffer() throws InterruptedException {
        List<FlightProvider> ps = new ArrayList<>();
        for (int i = 0; i < 6; i++) ps.add(new FixedProvider("p" + i, 20 * i, false, Currency.PLN, IntStream.range(0, 50).toArray()));
        ps.add(new FixedProvider("broken", 10, true, Currency.PLN, 1));
        assertEquals(300, Pipeline.run(ps, Q, 2));
    }

    @Test
    @Tag("stage4")
    void subscriberCancelsAfterTheLimit() throws InterruptedException {
        PrintingSubscriber sub = new PrintingSubscriber(5, 20, Duration.ofMillis(1));
        try (SubmissionPublisher<Offer> pub = new SubmissionPublisher<>()) {
            pub.subscribe(sub);
            for (int i = 0; i < 40; i++) pub.submit(new Offer("p", "f" + i, BigDecimal.ONE, Currency.PLN, 1));
        }
        long deadline = System.nanoTime() + 5_000_000_000L;
        while (sub.received() < 20 && System.nanoTime() < deadline) Thread.sleep(20);
        Thread.sleep(200);
        assertEquals(20, sub.received());
    }
}
