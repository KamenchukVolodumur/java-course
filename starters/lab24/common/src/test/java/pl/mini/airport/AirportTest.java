package pl.mini.airport;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.io.TempDir;
import pl.mini.airport.collections.PassengerStats;
import pl.mini.airport.collections.ScheduledDeparture;
import pl.mini.airport.locks.DispatcherLock;
import pl.mini.airport.locks.Gate;
import pl.mini.airport.locks.SpinLock;
import pl.mini.airport.locks.Transfers;
import pl.mini.airport.memory.Counters;
import pl.mini.airport.memory.LockFreeStack;
import pl.mini.airport.memory.TicketIds;
import pl.mini.airport.shared.DepartureBoard;
import pl.mini.airport.shared.Runways;
import pl.mini.airport.signals.*;

import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

@Timeout(30)
class AirportTest {

    interface Body { void run() throws Exception; }

    static void inThreads(int n, Body body) throws InterruptedException {
        List<Thread> ts = new ArrayList<>();
        Queue<Throwable> errors = new ConcurrentLinkedQueue<>();
        for (int i = 0; i < n; i++) ts.add(Thread.ofPlatform().start(() -> {
            try { body.run(); } catch (Throwable e) { errors.add(e); }
        }));
        for (Thread t : ts) t.join();
        if (!errors.isEmpty()) throw new AssertionError(errors.peek());
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void safeCountersAreExact() throws InterruptedException {
        for (Counters.Variant v : List.of(Counters.Variant.SYNCHRONIZED, Counters.Variant.ATOMIC_LONG,
                Counters.Variant.LONG_ADDER, Counters.Variant.VAR_HANDLE))
            assertEquals(8 * 100_000L, Counters.run(v, 8, 100_000), v.name());
        assertTrue(Counters.run(Counters.Variant.PLAIN, 8, 100_000) <= 800_000L);
    }

    @Test
    @Tag("stage1")
    void ticketIdsResetDaily() throws InterruptedException {
        AtomicReference<LocalDate> today = new AtomicReference<>(LocalDate.of(2025, 7, 1));
        TicketIds ids = new TicketIds(today::get);
        assertEquals("LO-0001", ids.next());
        assertEquals("LO-0002", ids.next());
        today.set(LocalDate.of(2025, 7, 2));
        assertEquals("LO-0001", ids.next());
        Set<String> seen = ConcurrentHashMap.newKeySet();
        inThreads(8, () -> { for (int i = 0; i < 1000; i++) assertTrue(seen.add(ids.next())); });
        assertEquals(8000, seen.size());
        assertTrue(seen.contains("LO-8001"));
    }

    @Test
    @Tag("stage1")
    void lockFreeStackLosesNothing() throws InterruptedException {
        LockFreeStack<Integer> stack = new LockFreeStack<>();
        AtomicInteger next = new AtomicInteger();
        inThreads(4, () -> { for (int i = 0; i < 100_000; i++) stack.push(next.getAndIncrement()); });
        boolean[] seen = new boolean[400_000];
        AtomicInteger popped = new AtomicInteger();
        inThreads(4, () -> {
            for (Optional<Integer> v = stack.pop(); v.isPresent(); v = stack.pop()) {
                synchronized (seen) { assertFalse(seen[v.get()], "duplicate " + v.get()); seen[v.get()] = true; }
                popped.incrementAndGet();
            }
        });
        assertEquals(400_000, popped.get());
        assertTrue(stack.pop().isEmpty());
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void orderedTransfersKeepTheInvariant() throws InterruptedException {
        Gate a = new Gate("A", 1_000_000), b = new Gate("B", 1_000_000);
        Thread t1 = Thread.ofPlatform().start(() -> { for (int i = 0; i < 200_000; i++) Transfers.moveOrdered(a, b, 1); });
        Thread t2 = Thread.ofPlatform().start(() -> { for (int i = 0; i < 200_000; i++) Transfers.moveOrdered(b, a, 1); });
        t1.join();
        t2.join();
        assertEquals(2_000_000, a.passengers() + b.passengers());
        assertEquals(1_000_000, a.passengers());
    }

    @Test
    @Tag("stage2")
    void tryLockTransfersKeepTheInvariant() throws InterruptedException {
        Gate a = new Gate("A", 1000), b = new Gate("B", 1000), c = new Gate("C", 1000);
        Gate[] gates = {a, b, c};
        inThreads(6, () -> {
            Random r = new Random();
            for (int i = 0; i < 20_000; i++) {
                Gate from = gates[r.nextInt(3)], to = gates[r.nextInt(3)];
                if (from != to) Transfers.moveTryLock(from, to, 1);
            }
        });
        assertEquals(3000, a.passengers() + b.passengers() + c.passengers());
    }

    @Test
    @Tag("stage2")
    void spinLockIsMutuallyExclusive() throws InterruptedException {
        SpinLock lock = new SpinLock();
        int[] counter = {0};
        inThreads(4, () -> {
            for (int i = 0; i < 100_000; i++) { lock.lock(); try { counter[0]++; } finally { lock.unlock(); } }
        });
        assertEquals(400_000, counter[0]);
    }

    @Test
    @Tag("stage2")
    void dispatcherLock(@TempDir Path dir) throws Exception {
        Path file = dir.resolve("airport.lock");
        Optional<DispatcherLock> first = DispatcherLock.tryAcquire(file);
        assertTrue(first.isPresent());
        first.get().close();
        Optional<DispatcherLock> again = DispatcherLock.tryAcquire(file);
        assertTrue(again.isPresent(), "the lock is released on close");
        again.get().close();
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void runwaysAllowAtMostThreeLandings() throws InterruptedException {
        Runways runways = new Runways(3);
        AtomicInteger now = new AtomicInteger(), max = new AtomicInteger(), landed = new AtomicInteger();
        inThreads(20, () -> {
            while (!runways.tryLand(Duration.ofMillis(100), () -> {
                max.accumulateAndGet(now.incrementAndGet(), Math::max);
                try { Thread.sleep(20); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                now.decrementAndGet();
            })) { }
            landed.incrementAndGet();
        });
        assertEquals(20, landed.get());
        assertTrue(max.get() <= 3, "max " + max.get());
        assertThrows(IllegalStateException.class, () -> runways.tryLand(Duration.ofSeconds(1), () -> { throw new IllegalStateException(); }));
        AtomicInteger after = new AtomicInteger();
        inThreads(3, () -> assertTrue(runways.tryLand(Duration.ofSeconds(1), after::incrementAndGet)));
        assertEquals(3, after.get(), "a failed landing must release its runway");
    }

    @Test
    @Tag("stage3")
    void departureBoards() throws InterruptedException {
        for (DepartureBoard board : List.of(DepartureBoard.synchronizedBoard(), DepartureBoard.readWriteBoard(), DepartureBoard.stampedBoard())) {
            board.update("LO1", "ON TIME");
            assertEquals(Optional.of("ON TIME"), board.status("LO1"));
            assertEquals(Optional.empty(), board.status("XX9"));
            AtomicInteger bad = new AtomicInteger();
            Thread writer = Thread.ofPlatform().start(() -> {
                for (int i = 0; i < 20_000; i++) board.update("F" + (i % 50), "S" + i);
            });
            inThreads(8, () -> {
                for (int i = 0; i < 20_000; i++) {
                    Optional<String> s = board.status("F" + (i % 50));
                    if (s.isPresent() && !s.get().startsWith("S")) bad.incrementAndGet();
                }
            });
            writer.join();
            assertEquals(0, bad.get());
            assertEquals(Optional.of("S19999"), board.status("F49"));
        }
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void baggageBelt() throws InterruptedException {
        BaggageBelt belt = new BaggageBelt(10);
        Set<String> got = ConcurrentHashMap.newKeySet();
        AtomicInteger overfull = new AtomicInteger();
        List<Thread> loaders = new ArrayList<>();
        for (int l = 0; l < 3; l++) {
            int id = l;
            loaders.add(Thread.ofPlatform().start(() -> {
                try { for (int i = 0; i < 1000; i++) { belt.put("bag-" + id + "-" + i); if (belt.size() > 10) overfull.incrementAndGet(); } }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }));
        }
        AtomicInteger taken = new AtomicInteger();
        inThreads(5, () -> { while (taken.getAndIncrement() < 3000) got.add(belt.take()); });
        for (Thread t : loaders) t.join();
        assertEquals(3000, got.size());
        assertEquals(0, overfull.get());
        assertEquals(0, belt.size());
    }

    @Test
    @Tag("stage4")
    void preFlightLatch() throws InterruptedException {
        assertTrue(PreFlight.prepare(Duration.ofSeconds(2), () -> { }, () -> { }, () -> { }));
        assertFalse(PreFlight.prepare(Duration.ofMillis(200), () -> { }, () -> {
            try { Thread.sleep(3000); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }));
    }

    @Test
    @Tag("stage4")
    void boardingGroupsAndPhases() throws InterruptedException {
        assertEquals(3, Boarding.board(30, 10));
        assertEquals(FlightPhases.PHASES, FlightPhases.fly(12, 3));
    }

    @Test
    @Tag("stage4")
    void exchangerAndParker() throws InterruptedException {
        var out = new CrewHandover.Logbook("A", "left engine checked");
        var in = new CrewHandover.Logbook("B", "fresh crew");
        CrewHandover.Logbook[] r = CrewHandover.handover(out, in);
        assertEquals(in, r[0]);
        assertEquals(out, r[1]);
        assertTrue(Parker.unparkBeforePark(Duration.ofSeconds(2)));
    }

    @Test
    @Tag("stage4")
    void passengerStats() throws InterruptedException {
        PassengerStats stats = new PassengerStats();
        String[] dest = {"LIS", "CDG", "JFK", "BCN", "LHR", "WAW", "OSL"};
        inThreads(8, () -> { for (int i = 0; i < 7000; i++) stats.record(dest[i % 7]); });
        stats.record("LIS");
        stats.record("OSL");
        assertEquals(8001, stats.count("LIS"));
        assertEquals(0, stats.count("NRT"));
        assertEquals(List.of("LIS", "OSL", "BCN", "CDG", "JFK"), stats.top(5));
    }

    @Test
    @Tag("stage4")
    void delayQueueReleasesFlightsInTimeOrder() throws InterruptedException {
        DelayQueue<ScheduledDeparture> q = new DelayQueue<>();
        long now = System.nanoTime();
        q.add(new ScheduledDeparture("LO3", now + 300_000_000L));
        q.add(new ScheduledDeparture("LO1", now + 100_000_000L));
        q.add(new ScheduledDeparture("LO2", now + 200_000_000L));
        assertNull(q.poll(), "nothing is due yet");
        assertEquals("LO1", q.take().flight());
        assertEquals("LO2", q.take().flight());
        assertEquals("LO3", q.take().flight());
        assertTrue(System.nanoTime() - now >= 300_000_000L);
    }
}
