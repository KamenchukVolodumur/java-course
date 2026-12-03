---
title: Lab 24: Synchronization — an Airport Dispatch Center
description: The Java memory model and visibility, volatile, atomic classes, compare-and-set, LongAdder and VarHandle, a lock-free stack; synchronized, ReentrantLock, reentrancy, deadlocks and their detection, a spin lock and inter-process locking; Semaphore, ReentrantReadWriteLock and StampedLock; wait/notify, CountDownLatch, CyclicBarrier, Phaser, Exchanger and LockSupport; ConcurrentHashMap, CopyOnWriteArrayList, BlockingQueue, DelayQueue and TransferQueue.
---

## Before You Start

An airport is a natural system of limited resources and coordination: runways, gates, the departure board, the baggage belt, boarding in groups. Each of its parts is a separate synchronization primitive. In Lab 08 (the order book) you already used some of them; here you cover the **whole** chapter, and for every primitive you write a demonstration that breaks without it.

```text
src/main/java/pl/mini/airport/
├── AirportDemo.java
├── memory/     VisibilityBug, Counters, TicketIds, LockFreeStack
├── locks/      Gate, Transfers, SpinLock, DispatcherLock
├── shared/     Runways, DepartureBoard
├── signals/    BaggageBelt, Boarding, PreFlight, FlightPhases, CrewHandover, Parker
└── collections/ PassengerStats, Listeners, Departures
```

### Rules

* Run every experiment several times: concurrency bugs are nondeterministic.
* Every "broken" variant stays in the code next to the fixed one: its demonstration prints what exactly went wrong.
* For measurements, at least 5 repetitions, take the median. JMH is even better (optional).
* No `Thread.sleep` for "synchronization" — only to simulate work.

## A Quick Theory Recap

```java
private volatile boolean running = true;          // visibility without atomicity
private final AtomicLong ids = new AtomicLong();  // an atomic increment
long next;
do { long cur = state.get(); next = f(cur); } while (!state.compareAndSet(cur, next));   // a CAS loop
```

```java
if (lock.tryLock(50, TimeUnit.MILLISECONDS)) {
    try { ... } finally { lock.unlock(); }
}
```

```java
synchronized (this) {
    while (queue.isEmpty()) wait();               // while, not if: spurious wakeups
    ...
    notifyAll();
}
```

## Stage 1: The Memory Model and Atomic Operations

### 1.1. VisibilityBug

After 1 s the main thread sets `stop = true`, while a worker spins `while (!stop) counter++;`.

| Variant | How to run | Expected |
| --- | --- | --- |
| no `volatile` | in a worker thread, `join(3000)` | the thread has **not** finished — print `still running after 3 s` |
| `volatile boolean stop` | the same | `stopped after ~1 s` |
| `AtomicBoolean stop` | the same | `stopped after ~1 s` |

Run the first variant without `-Xint`: the hang appears when the JIT hoists the read of `stop` out of the loop.

**Reading:** [Synchronization → The Java Memory Model](#12-introduction/sec-2) · [Synchronization → volatile](#12-introduction/sec-3)

### 1.2. Counters

`static long Counters.run(Variant variant, int threads, int perThread)` starts `threads` threads, each incrementing a shared counter `perThread` times in the `variant` way, waits for all of them and returns the final value of the counter (the correct one is `threads × perThread`).

8 threads × 10 million increments of a shared counter. The program prints a table (the median of 5 runs):

```text
variant                 result      expected    time
int count++             31457280    80000000    120 ms
volatile int count++    ...
synchronized            80000000    80000000    ...
AtomicLong              ...
LongAdder               ...
VarHandle.getAndAdd     ...
```

Add a `LongAdder + sum() after each increment` row, where `sum()` is read after every increment — it must be noticeably slower.

**Reading:** [Synchronization → The Atomic Classes](#12-introduction/sec-5-h0) · [Synchronization → LongAdder](#12-introduction/sec-5-h2)

### 1.3. TicketIds — CAS

A ticket number generator that **resets daily**: each call to `String next()` returns the next number of the day — `LO-0001`, `LO-0002`, …; on the first call of a new day numbering starts again from `LO-0001`. Safe for many threads: two calls never get the same number.

* the state is an `AtomicReference<State>`, `record State(LocalDate day, int seq)`;
* updates via `compareAndSet` in a loop (or `updateAndGet`);
* the current date comes from the constructor's `Supplier<LocalDate> today`, so a test can "roll over" the day.

Test: 8 threads × 10,000 numbers → all unique; after the day changes, numbering starts at `0001` again.

**Reading:** [Synchronization → Compare-and-Set](#12-introduction/sec-5-h1)

### 1.4. LockFreeStack

A Treiber stack `LockFreeStack<T>` on an `AtomicReference<Node<T>>`, with no lock at all: `push(T)` puts an element on top, `Optional<T> pop()` removes and returns the top element (an empty stack → `Optional.empty()`).

Test: 4 threads with 1 million `push`es each, then 4 threads `pop` — no element is lost or duplicated.

**Reading:** [Synchronization → Compare-and-Set](#12-introduction/sec-5-h1) · [Synchronization → VarHandle](#12-introduction/sec-5-h3)

## Stage 2: Exclusive Locking

### 2.1. Gate and Transfers — a Deadlock

A `Gate` has an `id` and a passenger count. The `Transfers` methods move `pax` passengers from gate `from` to gate `to`: `from` loses `pax`, `to` gains `pax`, and nobody else sees the state in between. Three versions: `moveNaive` (given), `moveOrdered`, `moveTryLock`.

1. **Naively:** `synchronized (from) { synchronized (to) { ... } }`. Two threads simultaneously move `A → B` and `B → A` in a loop — the program hangs.
2. **A watchdog:** a thread calls `ManagementFactory.getThreadMXBean().findDeadlockedThreads()` once a second and prints the participants and the locks they wait for.
3. **Fix 1:** lock ordering by `id`.
4. **Fix 2:** `ReentrantLock.tryLock(timeout)` for both gates with a rollback and a random pause before retrying.

The invariant (a test for both fixes): the total number of passengers across all gates is unchanged after 1 million moves.

**Reading:** [Exclusive Locking → Deadlocks](#12-exclusive-locking/sec-3)

### 2.2. A Private Lock and Reentrancy

* `Gate` synchronizes on a private `final Object lock`, not on `this`.
* A `synchronized` method calls another `synchronized` method of the same object — without hanging.
* For a `ReentrantLock`, print `getHoldCount()` at every nesting level.

**Reading:** [Exclusive Locking → Choosing the Lock Object](#12-exclusive-locking/sec-1-h0) · [Exclusive Locking → Reentrancy](#12-exclusive-locking/sec-1-h1)

### 2.3. LockBench

A program with `main` prints a table for 8 threads:

| Lock | Critical section | What to measure |
| --- | --- | --- |
| `ReentrantLock(false)` / `ReentrantLock(true)` | an increment | ops/s and the maximum wait of a single thread |
| `SpinLock` / `ReentrantLock` | an increment | ops/s |
| `SpinLock` / `ReentrantLock` | 1 ms of work | ops/s and CPU load (`OperatingSystemMXBean.getProcessCpuLoad()`) |

`SpinLock` — on an `AtomicBoolean` with `Thread.onSpinWait()`.

**Reading:** [Exclusive Locking → ReentrantLock](#12-exclusive-locking/sec-2) · [Exclusive Locking → Busy Waiting](#12-exclusive-locking/sec-4)

### 2.4. DispatcherLock — Locking Across Processes

The dispatcher runs as **one** instance only:

* `static Optional<DispatcherLock> tryAcquire(Path file)` returns the lock if no other process holds it, otherwise `Optional.empty()`; `close()` releases the lock;
* on startup — `FileChannel.tryLock()` on `airport.lock`;
* a second launch prints `another dispatcher is running` and exits with code 1;
* the lock is released on exit (try-with-resources).

**Reading:** [Exclusive Locking → Inter-Process Locking](#12-exclusive-locking/sec-5)

## Stage 3: Non-Exclusive Locking

### 3.1. Runways — Semaphore

3 runways, 20 plane threads:

* `boolean tryLand(Duration timeout, Runnable landing)` — if a runway frees up within `timeout`, runs `landing`, releases the runway and returns `true`; otherwise returns `false` (the plane is holding);
* landing — `tryAcquire(2, SECONDS)`;
* no runway → the plane "goes around" (prints `holding`) and tries again;
* the runway is released in `finally`.

Tests:

| Test | What to check |
| --- | --- |
| `atMostThree()` | at most 3 planes are on the runways at once |
| `releaseOnException()` | a plane whose landing throws still frees its runway: after all landings `availablePermits() == 3` |
| `releaseFromAnotherThread()` | `release()` from a thread that did not call `acquire` is allowed (unlike `unlock` of someone else's `ReentrantLock` → `IllegalMonitorStateException`) |

**Reading:** [Non-Exclusive Locking → Semaphore](#12-shared-locking/sec-1)

### 3.2. DepartureBoard — Readers and Writers

The board is a `Map<String, Flight>`: 16 reader threads and 1 writer (the dispatcher changes statuses).

Three implementations:

1. `synchronized`;
2. `ReentrantReadWriteLock`;
3. `StampedLock` with an **optimistic read**: `tryOptimisticRead` → read → `validate`, otherwise `readLock`.

`BoardBench` (`main`) prints the reader and writer throughput for each implementation.

A `noUpgrade()` test: in a `ReentrantReadWriteLock`, trying to take the write lock while holding the read lock fails (`tryLock(100, MILLISECONDS) == false`); downgrading write → read (take read, then release write) works.

**Reading:** [Non-Exclusive Locking → ReentrantReadWriteLock](#12-shared-locking/sec-2) · [Non-Exclusive Locking → StampedLock](#12-shared-locking/sec-3)

## Stage 4: Signaling and Concurrent Collections

### 4.1. BaggageBelt — a Bounded Buffer

A buffer for 10 suitcases: 3 loaders put, 5 passengers take.

| Version | Mechanism |
| --- | --- |
| 1 | `wait`/`notifyAll` in a `while` loop, without `java.util.concurrent` |
| 2 | a `ReentrantLock` with two `Condition`s: `notFull`, `notEmpty` |
| 3 | `ArrayBlockingQueue` |

A test for each version: 10,000 suitcases — each taken exactly once, never more than 10 in the buffer.

**Reading:** [Signaling → A Bounded Queue: Producer and Consumer](#12-signaling/sec-2) · [Signaling → wait and notify](#12-signaling/sec-1)

### 4.2. Coordinating Flight Preparation

| Class | Primitive | Behavior |
| --- | --- | --- |
| `PreFlight` | `CountDownLatch(3)` | refuelling, catering and cleaning finish before boarding; `await(5, SECONDS)` times out → `flight delayed` |
| `Boarding` | `CyclicBarrier(10, action)` | passengers board in groups of 10; the barrier action prints `group N boarded` |
| `FlightPhases` | `Phaser` | phases `BOARDING → TAXI → TAKEOFF → CRUISE`; passengers register dynamically (`register`), one who leaves before departure — `arriveAndDeregister`; `onAdvance` prints the phase and terminates the phaser after `CRUISE` |
| `CrewHandover` | `Exchanger<Logbook>` | the crews swap logbooks |
| `Parker` | `LockSupport.park()`/`unpark(thread)` | a simple "alarm clock" |

Tests:

| Test | What to check |
| --- | --- |
| `brokenBarrier()` | interrupting one participant → the rest get `BrokenBarrierException` |
| `unparkBeforePark()` | `unpark(t)` before `park()` — the thread does not block |
| `phaserDeregister()` | a passenger who left does not delay the move to `TAXI` |

**Reading:** [Signaling → CountDownLatch](#12-signaling/sec-3) · [Signaling → CyclicBarrier](#12-signaling/sec-4) · [Signaling → Phaser](#12-signaling/sec-5)

### 4.3. Concurrent Collections

| Class | Requirements |
| --- | --- |
| `PassengerStats` | passenger counts by destination: `record(dest)` adds one passenger, `count(dest)` returns the count, `top(n)` — the `n` destinations with the most passengers (ties by name). Inside — a `ConcurrentHashMap<String, LongAdder>`: `computeIfAbsent(dest, k -> new LongAdder()).increment()`; the top via `forEach`/`reduce` with a parallelism threshold |
| `Listeners` | board subscribers in a `CopyOnWriteArrayList` |
| `Departures` | a `DelayQueue<ScheduledDeparture>` (`Delayed`): the dispatcher `take()`s flights exactly at departure time (accelerated time) |
| takeoff clearance | `LinkedTransferQueue.transfer(...)` blocks until the pilot **accepts** the clearance |

Tests:

| Test | What to check |
| --- | --- |
| `computeIfAbsentIsAtomic()` | 8 threads × 100,000 increments over 10 keys via `computeIfAbsent` — the sum is exact |
| `synchronizedMapIteration()` | iterating a `Collections.synchronizedMap` while another thread writes → `ConcurrentModificationException`; a `ConcurrentHashMap` — no exception |
| `transferWaits()` | `transfer` does not return until a consumer calls `take`; `put` returns immediately |
| `delayOrder()` | flights leave the `DelayQueue` in departure-time order |

`CheckThenAct` (`main`): the same via `if (!map.containsKey(k)) map.put(k, new LongAdder())`, 20 repetitions — prints how many increments were lost in each.

`ListenersBench` (`main`): 1 million additions to a `CopyOnWriteArrayList` and a `Collections.synchronizedList` — print both times.

Commit, tag it `lab24` and push.

**Reading:** [Thread-Safe Collections → ConcurrentHashMap](#12-concurrent-collections/sec-2) · [Thread-Safe Collections → Other Collections](#12-concurrent-collections/sec-3) · [Thread-Safe Collections → BlockingQueue](#12-concurrent-collections/sec-4)
