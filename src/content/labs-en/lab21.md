---
title: Lab 21: Concurrency — a Flight Price Aggregator
description: Threads, states, daemon threads, interruption and exception handlers; executors, Future, invokeAll/invokeAny, cancellation, proper pool shutdown and scheduled tasks; CompletableFuture composition, timeouts, exception handling and results in completion order; a UI thread and a custom event loop; virtual threads, semaphores and pinning; parallel streams and Fork/Join; producer-consumer and the Flow API with backpressure.
---

## Before You Start

> [!NOTE]
> **Lectures:** 09.1 "Threads", 09.2 "Executors and Futures", 09.3 "Asynchronous Programming", 09.4 "Execution Context", 09.5 "Virtual Threads", 09.6 "Parallel Computing", 09.7 "Asynchronous Sequences" · **Time:** 3 h · **Points:** 10

The aggregator queries several ticket "providers", each of which responds slowly and sometimes fails, and collects the best offers. You will solve the same task with four generations of tools: from bare `Thread`s to `CompletableFuture`, virtual threads and the Flow API.

```text
src/main/java/pl/mini/flights/
├── FlightsDemo.java
├── model/      Query, Offer, Currency
├── provider/   FlightProvider, SimulatedProvider (given below), RateService
├── threads/    ThreadedSearch, Spinner
├── executors/  ExecutorSearch, PriceWatch
├── async/      AsyncSearch, UiThread, EventLoop
├── vthreads/   LoadTest
├── parallel/   OfferStats, MinPriceTask
└── stream/     OfferPublisher, PrintingSubscriber, Pipeline
```

### The Given Simulator

```java
public record Offer(String provider, String flight, BigDecimal price, Currency currency, int seats) { }

public final class SimulatedProvider implements FlightProvider {
    private final String name; private final long latencyMs; private final double failureRate;
    private final Random random;

    public SimulatedProvider(String name, long latencyMs, double failureRate, long seed) { ... }

    @Override
    public List<Offer> search(Query q) throws InterruptedException {
        Thread.sleep(latencyMs + random.nextInt((int) Math.max(1, latencyMs / 2)));   // responds to interrupt
        if (random.nextDouble() < failureRate) throw new IllegalStateException(name + " is down");
        return generateOffers(q);                                                       // 3–8 offers
    }
}
```

Use 5 providers with latencies of 200–1500 ms and failure probabilities of 0–0.3.

### Rules

* Every thread pool you create is shut down properly (`shutdown`/`awaitTermination` or try-with-resources for `ExecutorService` since Java 19).
* An `InterruptedException` is never "swallowed": either propagate it or restore the flag with `Thread.currentThread().interrupt()`.
* Give threads meaningful names — they show up in thread dumps and logs.

## A Quick Theory Recap

```java
try (var pool = Executors.newFixedThreadPool(4)) {                     // Java 19+: close() = shutdown + await
    Future<List<Offer>> f = pool.submit(() -> provider.search(q));
    List<Offer> offers = f.get(2, TimeUnit.SECONDS);                     // ExecutionException / TimeoutException
}
```

```java
CompletableFuture<List<Offer>> cf = CompletableFuture
        .supplyAsync(() -> call(provider, q), io)
        .completeOnTimeout(List.of(), 1, TimeUnit.SECONDS)
        .exceptionally(ex -> List.of());
```

```java
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    IntStream.range(0, 10_000).forEach(i -> exec.submit(() -> search(i)));
}
```

## Stage 1: Threads (2 pts)

### 1.1. ThreadedSearch

`List<Offer> search(Query q, Duration timeout)`:

1. creates **one `Thread` per provider**;
2. collects the results in a thread-safe list (`Collections.synchronizedList` or a `synchronized` block);
3. waits with `join(remaining time)`;
4. interrupts the ones that did not make it (`interrupt()`) and makes sure the thread has finished.

An `UncaughtExceptionHandler` prints `provider X failed: ...` — one provider failing does not affect the others.

### 1.2. Spinner — a Daemon Thread

While the search runs, a daemon thread prints `.` every second and does not keep the JVM from exiting.

### 1.3. Demonstrations in FlightsDemo

**Thread states.** Print `getState()` of a provider thread at four moments:

```text
before start: NEW
after start:  RUNNABLE
in sleep:     TIMED_WAITING
after join:   TERMINATED
```

Add two more threads: one waits for a held `synchronized` monitor (`BLOCKED`), the other on `join()` without a timeout (`WAITING`).

**A race.** Run the search 100 times, adding the results to a plain `ArrayList` without synchronization, and print the statistics:

```text
runs: 100, wrong count: 37, exceptions: 4 (ArrayIndexOutOfBoundsException)
```

Then the same experiment with a synchronized list — `wrong count: 0`.

## Stage 2: Executors and Futures (2 pts)

### 2.1. ExecutorSearch

| Method | Requirements |
| --- | --- |
| `searchAll(Query q, Duration timeout)` | `invokeAll(tasks, timeout)` on a `newFixedThreadPool`; for every `Future` tell apart success, `ExecutionException` (unwrap `getCause()`) and `CancellationException` (too late) |
| `searchFastest(Query q)` | `invokeAny`: the result of the first provider that answered **successfully**; the remaining tasks are cancelled |
| `shutdownGracefully(ExecutorService, Duration)` | `shutdown` → `awaitTermination` → `shutdownNow` → another `awaitTermination`; the interrupt flag is restored |

### 2.2. Cancellation

A `cancelInterrupts()` test:

1. start a slow provider with `submit`;
2. call `cancel(true)` after 300 ms;
3. check that the task's thread was interrupted (the provider sets an `AtomicBoolean interrupted` flag).

A `cancelWithoutInterrupt()` test: the same with `cancel(false)` — the task runs to the end, but `future.isCancelled()` is `true`.

### 2.3. PriceWatch — Scheduled Tasks

A `ScheduledExecutorService` checks a flight price every second and prints changes. The provider answers in 700 ms.

| Variant | What to print |
| --- | --- |
| `scheduleAtFixedRate` | the start time of each of 5 runs |
| `scheduleWithFixedDelay` | the same |

Print in the `run 3 at +2.0 s` format, so the difference between the variants is visible.

A `periodicTaskStopsAfterException()` test: a task that throws on its third run is not run again, and `future.get()` throws `ExecutionException`.

### 2.4. A Long Task

A 10 s background reindexing does not occupy a pool thread — run it in a separate thread named `reindex`.

## Stage 3: CompletableFuture and the Execution Context (3 pts)

### 3.1. AsyncSearch

`CompletableFuture<List<Offer>> search(Query q)`:

* every provider is a `supplyAsync` on its **own** `io` executor (not `commonPool`, since the tasks block);
* a 1 s timeout for each — `completeOnTimeout(List.of(), ...)`;
* a failure — `exceptionally` with a log line;
* all together — `allOf(...).thenApply(...)` → one combined list sorted by price.

### 3.2. Composition

| Task | Operator |
| --- | --- |
| convert all prices to PLN via `RateService.rate(from, to)`, which returns a `CompletableFuture<BigDecimal>` | `thenCompose` |
| the first flight's price + the seats left from a separate request → `record Quote(Offer offer, int seatsLeft)` | `thenCombine` |
| print each provider's answer as soon as it arrives | `thenAccept` on each |
| "the first answer" | `anyOf` |
| a timeout for the whole search | `orTimeout(2, SECONDS)` |

### 3.3. Cancellation

`cancel(true)` on the combined `CompletableFuture` does **not** interrupt running tasks. Add a `cancelAll()` method that keeps the `io` pool's `Future`s and cancels exactly those.

### 3.4. The Execution Context

* `UiThread` — a single-thread executor with a `ui` thread. Printing results happens **only** there: `thenAcceptAsync(..., ui)`.
* `EventLoop` — your own event loop: a `BlockingQueue<Runnable>`, `post(Runnable)`, a `take()` → `run()` loop, stopped with a "poison pill".
* Rewrite `UiThread` on top of `EventLoop` as an `Executor` (`loop::post`).

### Tests

| Test | What to check |
| --- | --- |
| `thenComposeVsThenApply()` | `thenApply` with a function returning a `CompletableFuture` gives `CompletableFuture<CompletableFuture<...>>`; `thenCompose` gives a flat result |
| `exceptionWrapping()` | `join()` throws `CompletionException`, `get()` — `ExecutionException`; `getCause()` of both is the original exception |
| `handleVsExceptionally()` | `handle` runs on both success and failure; `whenComplete` does not change the result |
| `cancelDoesNotInterrupt()` | after `cancel(true)` the pool task keeps running; after `cancelAll()` it is interrupted |
| `uiThread()` | code in `thenAcceptAsync(..., ui)` sees `Thread.currentThread().getName()` = `ui` |
| `completedFutureRunsInCaller()` | `thenApply` on an already completed future runs in the calling thread |

## Stage 4: Virtual Threads, Parallelism, Asynchronous Sequences (3 pts)

### 4.1. LoadTest — Virtual Threads

10,000 searches (each ~200 ms of "waiting") in two ways. The program prints a table:

```text
executor                       time      peak platform threads
newFixedThreadPool(200)        10.4 s    215
newVirtualThreadPerTaskExecutor 0.4 s    25
```

Take the peak thread count from `ThreadMXBean.getPeakThreadCount()` (`resetPeakThreadCount()` between runs).

### 4.2. Limiting Concurrency

A provider handles at most 50 concurrent requests — limit it with a `Semaphore(50)`, **not** with a pool of virtual threads. The provider tracks the maximum number of concurrent requests; LoadTest prints `max concurrent: 50`.

### 4.3. Pinning

1. Run `Thread.sleep` inside a `synchronized` block in a virtual thread.
2. Capture the pinning with the `jdk.VirtualThreadPinned` JFR event (or `-Djdk.tracePinnedThreads=full` on JDK 21–23).
3. Replace `synchronized` with a `ReentrantLock` — the pinning events are gone (on JDK 24+ there are none in either variant).

### 4.4. ScopedValue

Pass the `requestId` for logs through a `ScopedValue` (JDK 25; a preview with `--enable-preview` on 21–24) instead of a `ThreadLocal`.

Bonus (preview): rewrite `AsyncSearch` with `StructuredTaskScope` — "all or nothing" and "first success".

### 4.5. Parallel Computation

| Task | Requirements |
| --- | --- |
| `OfferStats` | 5 million generated offers: the average price, the minimum, a histogram by provider; print the `stream()` and `parallelStream()` times |
| `MinPriceTask extends RecursiveTask<Offer>` | the minimum of an array with a 10,000 threshold; run in a `ForkJoinPool` |
| early exit | **any** offer below 100 PLN via `parallelStream().filter(...).findAny()` |

Add rows to `OfferStats` where the parallel stream is **slower**: 1000 elements, and a `LinkedList` of 5 million elements.

A `nonAssociativeReduce()` test: `reduce(BigDecimal.ZERO, (a, b) -> a.add(b).divide(TWO))` gives different results sequentially and in parallel, while the associative `reduce(ZERO, BigDecimal::add)` gives the same.

### 4.6. Producer-Consumer

Providers put offers into an `ArrayBlockingQueue<Offer>(100)`, two consumers process them. Shutdown — a "poison pill" per consumer. Check: the number processed = the number sent.

### 4.7. The Flow API

* `OfferPublisher` on top of `SubmissionPublisher<Offer>` publishes offers as they arrive.
* `PrintingSubscriber` requests 5 items at a time (`request(5)`), processes them with a delay (a slow consumer) and **cancels** the subscription after 20 offers (`subscription.cancel()`).
* A slow subscriber with a buffer of 4: publish via `offer(item, 100, MILLISECONDS, onDrop)`; `onDrop` counts the dropped items, the program prints `dropped: N`.

Bonus: your own `Flow.Publisher<LocalTime>` that generates departure times and correctly honours `request(n)`.

Commit, tag it `lab21` and push.
