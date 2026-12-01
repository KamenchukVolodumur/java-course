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
* Give threads meaningful names — it will help with the ❓ questions.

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

### ThreadedSearch

* `List<Offer> search(Query q, Duration timeout)` creates **one `Thread` per provider**, collects the results into a thread-safe list (`Collections.synchronizedList` or a `synchronized` block) and waits for completion with `join(remaining time)`.
* Interrupt the providers that did not make it in time (`interrupt()`) and make sure the thread really finished.
* Install an `UncaughtExceptionHandler` that prints `provider X failed: ...` — one provider's failure must not affect the others.

### Spinner — a Daemon Thread

* While the search runs, a daemon thread prints `.` every second; it must not prevent the JVM from exiting. ❓ What happens if you make it a regular (non-daemon) thread and never stop it?

### Thread States

* ❓ Print `getState()` of one provider thread before `start()`, right after it, during `sleep` and after `join`. Which state marks a thread waiting for a `synchronized` monitor, and which one a thread in `join()` without a timeout?
* ❓ Rewrite adding to the list **without** synchronization (a plain `ArrayList`) and run it 100 times. What happens to the number of offers and why is an `ArrayIndexOutOfBoundsException` sometimes thrown?

## Stage 2: Executors and Futures (2 pts)

### ExecutorSearch

* `searchAll(Query q, Duration timeout)` — `invokeAll(tasks, timeout)` on a `newFixedThreadPool`; for every `Future` distinguish: success, `ExecutionException` (unwrap `getCause()`), `CancellationException` (did not make it).
* `searchFastest(Query q)` — `invokeAny`: returns the result of the first provider that responded **successfully**. ❓ What happens to the remaining tasks?
* Cancellation: start a slow provider with `submit`, call `cancel(true)` after 300 ms and show that the thread received the interrupt. ❓ How does `cancel(false)` differ from `cancel(true)`?
* Pool shutdown — write a method `shutdownGracefully(ExecutorService, Duration)` following the classic pattern `shutdown` → `awaitTermination` → `shutdownNow` → another `awaitTermination`, restoring the interrupt flag.
* ❓ How do `newFixedThreadPool`, `newCachedThreadPool`, `newSingleThreadExecutor`, `newWorkStealingPool` and `ForkJoinPool.commonPool()` differ? Which aggregator task would you choose each one for?

### PriceWatch — Scheduled Tasks

* A `ScheduledExecutorService` checks a flight's price every second and prints changes. Make variants with `scheduleAtFixedRate` and `scheduleWithFixedDelay` using a provider that takes 700 ms to respond. ❓ How does each variant behave? What happens to a periodic task if it throws an exception once?
* A long task (a 10 s background reindex) must not occupy a pool thread — run it in a separate named thread.

## Stage 3: CompletableFuture and the Execution Context (3 pts)

### AsyncSearch

* `CompletableFuture<List<Offer>> search(Query q)`:
  * each provider is a `supplyAsync` on your **own** executor `io` (not `commonPool`, because the tasks block);
  * a 1 s timeout for each — `completeOnTimeout(List.of(), ...)`; a failure — `exceptionally` with a log line;
  * all together — `allOf(...).thenApply(...)` → a combined list sorted by price.
* Currency conversion: `RateService.rate(Currency from, Currency to)` returns a `CompletableFuture<BigDecimal>`. Convert all prices to PLN with `thenCompose` (not `thenApply`!). ❓ What would `thenApply` give if the function itself returns a `CompletableFuture`?
* `thenCombine`: the price of the first flight + the available seats from a separate request → `record Quote(Offer offer, int seatsLeft)`.
* In completion order: print each provider's response as soon as it arrives (`thenAccept` on each), and return `anyOf` as "the first response".
* `orTimeout(2, SECONDS)` for the whole search; ❓ how do `handle` and `whenComplete` differ from `exceptionally`? Which exception wraps the error in `join()` and in `get()`?
* Cancellation: `cancel(true)` on the combined `CompletableFuture` does **not** interrupt the running tasks. ❓ Show this and explain how to pass cancellation on to the providers (for example, through the pool's stored `Future`s).

### The Execution Context

* `UiThread` is a single-threaded executor with a thread named `ui`. All "UI updates" (printing results) run **only** on it: `thenAcceptAsync(..., ui)`. Add the check `assert Thread.currentThread().getName().equals("ui")`.
* ❓ On which thread does `thenApply` run if the future is already complete at the time of the call? And if it is not yet?
* `EventLoop` — a custom event loop: a `BlockingQueue<Runnable>`, a `post(Runnable)` method, a `take()`→`run()` loop, stopped with a "poison pill". Rewrite `UiThread` on top of `EventLoop` as an `Executor` (`loop::post`).

## Stage 4: Virtual Threads, Parallelism, Asynchronous Sequences (3 pts)

### LoadTest — Virtual Threads

* 10,000 searches (each with ~200 ms of "waiting") through `newFixedThreadPool(200)` and through `newVirtualThreadPerTaskExecutor()`. ❓ Fill in a table of the time and the peak number of platform threads (`ThreadMXBean.getPeakThreadCount()`).
* A provider tolerates at most 50 concurrent requests — limit the concurrency with a `Semaphore(50)`, **not** with a pool of virtual threads. ❓ Why are virtual threads not pooled?
* Pinning: run `Thread.sleep` inside a `synchronized` block on a virtual thread and check it with the JFR event `jdk.VirtualThreadPinned` (or `-Djdk.tracePinnedThreads=full` on JDK 21–23). Replace `synchronized` with a `ReentrantLock`. ❓ What changed in JDK 24 (JEP 491)?
* Pass the `requestId` for logs through a `ScopedValue` (JDK 25; preview on 21–24 with `--enable-preview`) instead of a `ThreadLocal`. ❓ Why does `ThreadLocal` combine poorly with a million virtual threads?
* Bonus (preview): rewrite `AsyncSearch` with `StructuredTaskScope` — "all or nothing" and "first successful".

### Parallel Computing

* `OfferStats` — 5 million generated offers: the average price, the minimum, a histogram per provider. Compare `stream()` and `parallelStream()`. ❓ When is a parallel stream **slower** (small volume, `LinkedList`, `sorted`, `forEachOrdered`, locking)?
* `MinPriceTask extends RecursiveTask<Offer>` — finding the minimum in an array with a threshold of 10,000; run it in a `ForkJoinPool`. ❓ How do `fork()`/`join()` use work stealing?
* Early exit: find **any** offer cheaper than 100 PLN with `parallelStream().filter(...).findAny()` and explain the difference from `findFirst()`.
* ❓ Why does `reduce(BigDecimal.ZERO, (a, b) -> a.add(b).divide(TWO))` give different results in parallel mode? What is associativity and why is it mandatory?

### Asynchronous Sequences

* Producer-consumer: providers put offers into an `ArrayBlockingQueue<Offer>(100)`, two consumers process them; shutdown is a "poison pill" per consumer.
* The Flow API: `OfferPublisher`, based on `SubmissionPublisher<Offer>`, publishes offers as they arrive. `PrintingSubscriber` requests 5 elements at a time (`request(5)`), processes them with a delay (a slow consumer) and **cancels** the subscription after 20 offers (`subscription.cancel()`).
* ❓ What does `SubmissionPublisher.submit` do when the subscriber's buffer is full? How does `offer(..., timeout, onDrop)` differ? What is backpressure and why is it needed?
* Bonus: write your own `Flow.Publisher<LocalTime>` that generates departure times while correctly honoring `request(n)`.

Commit, tag it `lab21` and push.
