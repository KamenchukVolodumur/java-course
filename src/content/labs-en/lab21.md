---
title: Lab 21: Concurrency — a Flight Price Aggregator
description: Threads, states, daemon threads, interruption and exception handlers; executors, Future, invokeAll/invokeAny, cancellation, proper pool shutdown and scheduled tasks; CompletableFuture composition, timeouts, exception handling and results in completion order; a UI thread and a custom event loop; virtual threads, semaphores and pinning; parallel streams and Fork/Join; producer-consumer and the Flow API with backpressure.
---

## Before You Start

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

## Stage 1: Threads

### 1.1. ThreadedSearch

`List<Offer> search(Query q, Duration timeout)` queries all providers in parallel and returns the offers of those that answered within `timeout`; answers from providers that were too late or failed are not included. The implementation:

1. creates **one `Thread` per provider**;
2. collects the results in a thread-safe list (`Collections.synchronizedList` or a `synchronized` block);
3. waits with `join(remaining time)`;
4. interrupts the ones that did not make it (`interrupt()`) and makes sure the thread has finished.

An `UncaughtExceptionHandler` prints `provider X failed: ...` — one provider failing does not affect the others.

**Reading:** [Threads → Creating Threads](#09-threads/sec-1) · [Threads → Waiting and Sleeping](#09-threads/sec-2) · [Threads → Exceptions in Threads](#09-threads/sec-5)

### 1.2. Spinner — a Daemon Thread

While the search runs, a daemon thread prints `.` every second and does not keep the JVM from exiting.

**Reading:** [Threads → Ordinary and Daemon Threads](#09-threads/sec-3) · [Threads → Interruption](#09-threads/sec-6)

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

**Reading:** [Threads → Thread States](#09-threads/sec-2-h0) · [Threads → Thread Safety and Synchronization](#09-threads/sec-4)

## Stage 2: Executors and Futures

### 2.1. ExecutorSearch

| Method | What it does | Requirements |
| --- | --- | --- |
| `List<Offer> searchAll(Query q, Duration timeout)` | the same as `ThreadedSearch.search`: the offers of all providers that made it within `timeout` | `invokeAll(tasks, timeout)` on a `newFixedThreadPool`; for every `Future` tell apart success, `ExecutionException` (unwrap `getCause()`) and `CancellationException` (too late) |
| `List<Offer> searchFastest(Query q)` | the offers of only **one** provider — the first that answered **successfully**; the remaining tasks are cancelled | `invokeAny` |
| `static boolean shutdownGracefully(ExecutorService pool, Duration timeout)` | stops the pool: lets tasks finish within `timeout` and interrupts those that did not; returns `true` if the pool did stop | `shutdown` → `awaitTermination` → `shutdownNow` → another `awaitTermination`; the interrupt flag is restored |

**Reading:** [Executors and Future → Tasks and Executors](#09-executors-futures/sec-0) · [Executors and Future → Getting the Result](#09-executors-futures/sec-2) · [Executors and Future → Several Tasks: invokeAll and invokeAny](#09-executors-futures/sec-4)

### 2.2. Cancellation

A `cancelInterrupts()` test:

1. start a slow provider with `submit`;
2. call `cancel(true)` after 300 ms;
3. check that the task's thread was interrupted (the provider sets an `AtomicBoolean interrupted` flag).

A `cancelWithoutInterrupt()` test: the same with `cancel(false)` — the task runs to the end, but `future.isCancelled()` is `true`.

**Reading:** [Executors and Future → Cancellation](#09-executors-futures/sec-5) · [Threads → Interruption](#09-threads/sec-6)

### 2.3. PriceWatch — Scheduled Tasks

A `ScheduledExecutorService` checks a flight price every second and prints changes. The provider answers in 700 ms.

| Variant | What to print |
| --- | --- |
| `scheduleAtFixedRate` | the start time of each of 5 runs |
| `scheduleWithFixedDelay` | the same |

Print in the `run 3 at +2.0 s` format, so the difference between the variants is visible.

A `periodicTaskStopsAfterException()` test: a task that throws on its third run is not run again, and `future.get()` throws `ExecutionException`.

**Reading:** [Executors and Future → Scheduled Tasks](#09-executors-futures/sec-8)

### 2.4. A Long Task

A 10 s background reindexing does not occupy a pool thread — run it in a separate thread named `reindex`.

**Reading:** [Executors and Future → Long-Running Tasks](#09-executors-futures/sec-7) · [Executors and Future → Shutting a Pool Down](#09-executors-futures/sec-6)

## Stage 3: CompletableFuture and the Execution Context

### 3.1. AsyncSearch

`CompletableFuture<List<Offer>> search(Query q)` returns the future result at once, without blocking the caller; once every provider has answered (or timed out), it holds all the offers sorted by price:

* every provider is a `supplyAsync` on its **own** `io` executor (not `commonPool`, since the tasks block);
* a 1 s timeout for each — `completeOnTimeout(List.of(), ...)`;
* a failure — `exceptionally` with a log line;
* all together — `allOf(...).thenApply(...)` → one combined list sorted by price.

**Reading:** [Asynchronous Programming → CompletableFuture](#09-async-programming/sec-1) · [Asynchronous Programming → Parallel Execution](#09-async-programming/sec-3) · [Asynchronous Programming → Waiting for Several Tasks](#09-async-programming/sec-4)

### 3.2. Composition

| Task | Operator |
| --- | --- |
| convert all prices to PLN via `RateService.rate(from, to)`, which returns a `CompletableFuture<BigDecimal>` | `thenCompose` |
| the first flight's price + the seats left from a separate request → `record Quote(Offer offer, int seatsLeft)` | `thenCombine` |
| print each provider's answer as soon as it arrives | `thenAccept` on each |
| "the first answer" | `anyOf` |
| a timeout for the whole search | `orTimeout(2, SECONDS)` |

**Reading:** [Asynchronous Programming → Composing Stages](#09-async-programming/sec-2) · [Asynchronous Programming → Exceptions](#09-async-programming/sec-5)

### 3.3. Cancellation

`cancel(true)` on the combined `CompletableFuture` does **not** interrupt running tasks. Add a `cancelAll()` method that interrupts every running provider request: keep the `io` pool's `Future`s and cancel exactly those.

**Reading:** [Asynchronous Programming → Cancellation](#09-async-programming/sec-7) · [Asynchronous Programming → Timeouts](#09-async-programming/sec-6)

### 3.4. The Execution Context

* `UiThread` — a single-thread executor with a `ui` thread. Printing results happens **only** there: `thenAcceptAsync(..., ui)`.
* `EventLoop` — your own event loop: one thread runs the tasks passed via `post(Runnable)` one at a time, in arrival order. Inside — a `BlockingQueue<Runnable>`, a `take()` → `run()` loop, stopped with a "poison pill".
* Rewrite `UiThread` on top of `EventLoop` as an `Executor` (`loop::post`).

**Reading:** [Execution Context → Continuations on a Given Executor](#09-execution-context/sec-4) · [Execution Context → A Single-Threaded Executor](#09-execution-context/sec-2) · [Asynchronous Programming → How Continuations Run](#09-async-programming/sec-1-h0)

### Tests

| Test | What to check |
| --- | --- |
| `thenComposeVsThenApply()` | `thenApply` with a function returning a `CompletableFuture` gives `CompletableFuture<CompletableFuture<...>>`; `thenCompose` gives a flat result |
| `exceptionWrapping()` | `join()` throws `CompletionException`, `get()` — `ExecutionException`; `getCause()` of both is the original exception |
| `handleVsExceptionally()` | `handle` runs on both success and failure; `whenComplete` does not change the result |
| `cancelDoesNotInterrupt()` | after `cancel(true)` the pool task keeps running; after `cancelAll()` it is interrupted |
| `uiThread()` | code in `thenAcceptAsync(..., ui)` sees `Thread.currentThread().getName()` = `ui` |
| `completedFutureRunsInCaller()` | `thenApply` on an already completed future runs in the calling thread |

## Stage 4: Virtual Threads, Parallelism, Asynchronous Sequences

### 4.1. LoadTest — Virtual Threads

10,000 searches (each ~200 ms of "waiting") in two ways. The program prints a table:

```text
executor                       time      peak platform threads
newFixedThreadPool(200)        10.4 s    215
newVirtualThreadPerTaskExecutor 0.4 s    25
```

Take the peak thread count from `ThreadMXBean.getPeakThreadCount()` (`resetPeakThreadCount()` between runs).

**Reading:** [Virtual Threads → Creating](#09-virtual-threads/sec-1) · [Virtual Threads → Scale](#09-virtual-threads/sec-2)

### 4.2. Limiting Concurrency

A provider handles at most 50 concurrent requests — limit it with a `Semaphore(50)`, **not** with a pool of virtual threads. The provider tracks the maximum number of concurrent requests; LoadTest prints `max concurrent: 50`.

**Reading:** [Virtual Threads → Limit Concurrency with a Semaphore](#09-virtual-threads/sec-4-h1)

### 4.3. Pinning

1. Run `Thread.sleep` inside a `synchronized` block in a virtual thread.
2. Capture the pinning with the `jdk.VirtualThreadPinned` JFR event (or `-Djdk.tracePinnedThreads=full` on JDK 21–23).
3. Replace `synchronized` with a `ReentrantLock` — the pinning events are gone (on JDK 24+ there are none in either variant).

**Reading:** [Virtual Threads → Pinning](#09-virtual-threads/sec-4-h2)

### 4.4. ScopedValue

Pass the `requestId` for logs through a `ScopedValue` (JDK 25; a preview with `--enable-preview` on 21–24) instead of a `ThreadLocal`.

Bonus (preview): rewrite `AsyncSearch` with `StructuredTaskScope` — "all or nothing" and "first success".

**Reading:** [Virtual Threads → ThreadLocal and ScopedValue](#09-virtual-threads/sec-4-h3)

### 4.5. Parallel Computation

| Task | Requirements |
| --- | --- |
| `OfferStats` | 5 million generated offers: the average price, the minimum, a histogram by provider; print the `stream()` and `parallelStream()` times |
| `MinPriceTask extends RecursiveTask<Offer>` | the minimum of an array with a 10,000 threshold; run in a `ForkJoinPool` |
| early exit | **any** offer below 100 PLN via `parallelStream().filter(...).findAny()` |

Add rows to `OfferStats` where the parallel stream is **slower**: 1000 elements, and a `LinkedList` of 5 million elements.

A `nonAssociativeReduce()` test: `reduce(BigDecimal.ZERO, (a, b) -> a.add(b).divide(TWO))` gives different results sequentially and in parallel, while the associative `reduce(ZERO, BigDecimal::add)` gives the same.

**Reading:** [Parallel Computing → A Parallel for Loop](#09-parallel/sec-2) · [Parallel Computing → Fork/Join](#09-parallel/sec-5) · [Parallel Computing → When Parallelism Pays Off](#09-parallel/sec-6)

### 4.6. Producer-Consumer

Providers put offers into an `ArrayBlockingQueue<Offer>(100)`, two consumers process them. Shutdown — a "poison pill" per consumer. Check: the number processed = the number sent.

**Reading:** [Asynchronous Sequences → Producer and Consumer](#09-async-sequences/sec-1-h0)

### 4.7. The Flow API

* `OfferPublisher` on top of `SubmissionPublisher<Offer>` publishes offers as they arrive.
* `PrintingSubscriber` requests 5 items at a time (`request(5)`), processes them with a delay (a slow consumer) and **cancels** the subscription after 20 offers (`subscription.cancel()`).
* A slow subscriber with a buffer of 4: publish via `offer(item, 100, MILLISECONDS, onDrop)`; `onDrop` counts the dropped items, the program prints `dropped: N`.

Bonus: your own `Flow.Publisher<LocalTime>` that generates departure times and correctly honours `request(n)`.

Commit, tag it `lab21` and push.

**Reading:** [Asynchronous Sequences → The Flow API](#09-async-sequences/sec-2) · [Asynchronous Sequences → SubmissionPublisher](#09-async-sequences/sec-2-h0)
