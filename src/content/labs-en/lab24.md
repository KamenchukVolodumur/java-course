---
title: Lab 24: Synchronization — an Airport Dispatch Center
description: The Java memory model and visibility, volatile, atomic classes, compare-and-set, LongAdder and VarHandle, a lock-free stack; synchronized, ReentrantLock, reentrancy, deadlocks and their detection, a spin lock and inter-process locking; Semaphore, ReentrantReadWriteLock and StampedLock; wait/notify, CountDownLatch, CyclicBarrier, Phaser, Exchanger and LockSupport; ConcurrentHashMap, CopyOnWriteArrayList, BlockingQueue, DelayQueue and TransferQueue.
---

## Before You Start

> [!NOTE]
> **Lectures:** 12.1 "Introduction", 12.2 "Exclusive Locking", 12.3 "Non-Exclusive Locking", 12.4 "Signaling", 12.5 "Concurrent Collections" · **Time:** 3 h · **Points:** 10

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

* Run every experiment several times: concurrency bugs are nondeterministic. Put the results and an explanation for every ❓ into `NOTES.md`.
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

## Stage 1: The Memory Model and Atomic Operations (2 pts)

### VisibilityBug

* After 1 s the main thread sets `stop = true`, while a worker spins in `while (!stop) counter++;`. Run it **without** `volatile`. ❓ Does the program terminate? Explain it through the JIT (hoisting the read out of the loop) and the happens-before relation. Fix it with `volatile` and, alternatively, `AtomicBoolean`.
* ❓ Which other actions create happens-before (starting/`join`ing a thread, leaving `synchronized`, writing a `volatile`, `final` fields after the constructor)?

### Counters

8 threads × 10 million increments of a shared counter:

| Variant | Result | Time |
| --- | --- | --- |
| `int count++` without synchronization | | |
| `volatile int count++` | | |
| `synchronized` | | |
| `AtomicLong.incrementAndGet()` | | |
| `LongAdder.increment()` | | |
| `VarHandle.getAndAdd` on a `long` field | | |

❓ Why does `volatile` not save `count++`? Why is `LongAdder` faster than `AtomicLong` under high contention and when is it worse (frequent `sum()` reads)?

### TicketIds — CAS

* A ticket number generator `LO-0001`, `LO-0002`, ... that **resets daily**: the state is an `AtomicReference<State>` with a record `State(LocalDate day, int seq)`; updates via `compareAndSet` in a loop (or `updateAndGet`). ❓ Why can a single `AtomicInteger` not do this?

### LockFreeStack

* A Treiber stack `LockFreeStack<T>` on an `AtomicReference<Node<T>>`: `push`, `pop` (returns `Optional<T>`), without any lock. Check it: 4 threads with 1 million `push`es each, then 4 threads `pop` — no element is lost or duplicated. ❓ What is the ABA problem and why does it not occur here in garbage-collected Java?

## Stage 2: Exclusive Locking (3 pts)

### Gate and Transfers — a Deadlock

* A `Gate` has an `id` and a passenger count. `Transfers.move(Gate from, Gate to, int pax)` naively: `synchronized (from) { synchronized (to) { ... } }`.
* Two threads simultaneously move `A → B` and `B → A` in a loop. ❓ Reproduce the deadlock and add a thread dump — `jstack <pid>` or `jcmd <pid> Thread.print` — to `NOTES.md`.
* Programmatic detection: a "watchdog" thread calls `ManagementFactory.getThreadMXBean().findDeadlockedThreads()` once per second and prints the participants.
* Fix 1: **lock ordering** by `id`. Fix 2: `ReentrantLock.tryLock(timeout)` for both gates with a rollback and a random pause. ❓ What is a livelock and how does a random pause prevent it?
* Invariant: the total number of passengers across all gates is unchanged after 1 million transfers.

### Choosing the Lock and Reentrancy

* ❓ Why must you not synchronize on a `String` literal, on an `Integer` or on `this` in a public class? Rewrite `Gate` with a private `final Object lock`.
* Show reentrancy: a `synchronized` method calls another `synchronized` method of the same object; for a `ReentrantLock`, print `getHoldCount()`.
* A fair `new ReentrantLock(true)` versus an unfair one: ❓ compare the throughput and the maximum waiting time of a thread.

### SpinLock and Busy Waiting

* A `SpinLock` on an `AtomicBoolean` with `Thread.onSpinWait()`. ❓ Compare it with `ReentrantLock` for very short (an increment) and long (1 ms) critical sections. When is busy waiting justified?

### DispatcherLock — Inter-Process Locking

* The dispatch center may run as **one** instance only: on startup, `FileChannel.tryLock()` on `airport.lock`. A second launch of the program prints `another dispatcher is running` and exits. ❓ Why does a `FileLock` not protect against threads of the same JVM?

## Stage 3: Non-Exclusive Locking (2 pts)

### Runways — Semaphore

* 3 runways, 20 aircraft threads. Landing is `tryAcquire(2, SECONDS)`; if no runway is free, the aircraft "goes around" (prints `holding`) and tries again. The runway is released in `finally`.
* ❓ How does a semaphore with 1 permit differ from a lock (who may call `release`)? What happens if you forget `release` on an exception?

### DepartureBoard — Readers and Writers

* The board is a `Map<String, Flight>`; 16 reader threads (passengers looking at the board) and 1 writer (the dispatcher changing statuses).
* Three implementations: `synchronized`, `ReentrantReadWriteLock`, `StampedLock` with an **optimistic read** (`tryOptimisticRead` → read → `validate`, otherwise `readLock`). ❓ A table of reader throughput; why is an optimistic read cheaper and why is `StampedLock` not reentrant?
* ❓ Can a read lock of a `ReentrantReadWriteLock` be upgraded to a write lock? Can a write lock be downgraded to a read lock?

## Stage 4: Signaling and Concurrent Collections (3 pts)

### Signaling

* `BaggageBelt` — a bounded buffer of 10 suitcases on `wait`/`notifyAll` (without `java.util.concurrent`): 3 loaders put, 5 passengers take. ❓ Replace `while` with `if` and `notifyAll` with `notify` — demonstrate what can break. Then rewrite it with a `ReentrantLock` and two `Condition`s (`notFull`, `notEmpty`) and compare it with `ArrayBlockingQueue`.
* `PreFlight` — a `CountDownLatch(3)`: refueling, catering and cleaning (three threads) must finish before boarding starts. A timeout `await(5, SECONDS)` → a flight delay.
* `Boarding` — a `CyclicBarrier(10, action)`: passengers board in groups of 10; the barrier action prints `group N boarded`. ❓ What happens to all participants if one thread is interrupted at the barrier (`BrokenBarrierException`)?
* `FlightPhases` — a `Phaser`: phases `BOARDING → TAXI → TAKEOFF → CRUISE`. Passengers register dynamically (`register`), and a passenger who leaves the aircraft before departure calls `arriveAndDeregister`. Override `onAdvance` to print the phase name and terminate the phaser after `CRUISE`.
* `CrewHandover` — an `Exchanger<Logbook>`: the outgoing and incoming crews exchange logbooks.
* `Parker` — a simple "alarm clock" on `LockSupport.park()`/`unpark(thread)`. ❓ Why is an `unpark` before `park` not lost, while a `notify` before `wait` is?

### Concurrent Collections

* `PassengerStats`: a `ConcurrentHashMap<String, LongAdder>` of passengers per destination — `computeIfAbsent(dest, k -> new LongAdder()).increment()`; the top 5 destinations via `forEach`/`reduce` with a parallelism threshold. ❓ Why is `if (!map.containsKey(k)) map.put(k, ...)` a bug even on a `ConcurrentHashMap`, and what should replace it?
* ❓ `Collections.synchronizedMap` + iterating without an external `synchronized` — demonstrate a `ConcurrentModificationException` and explain why the (weakly consistent) iterators of `ConcurrentHashMap` do not throw it.
* `Listeners` — board subscribers in a `CopyOnWriteArrayList`; ❓ when is this collection appropriate and when is it catastrophically slow?
* `Departures` — a `DelayQueue<ScheduledDeparture>` (`Delayed`): a dispatcher thread `take()`s flights exactly at departure time (simulated accelerated time).
* `LinkedTransferQueue.transfer(...)`: handing a takeoff clearance to a pilot blocks until the pilot **accepts** it. ❓ How does `transfer` differ from `put`?
* ❓ Why are immutable collections (`List.of`, `Map.copyOf`) better than concurrent ones when the data does not change after publication? What does safe publication through a `final` field guarantee?

Commit, tag it `lab24` and push.
