---
title: Lab 18: Collections — a City Transit Network
description: Custom Iterables and iterators as state machines, lazy generators and iterator composition, fail-fast and ListIterator; HashMap, TreeMap, LinkedHashMap and the sequenced collections of Java 21, key requirements, sets, ArrayDeque and PriorityQueue (BFS and Dijkstra), immutable collections and the Collections utilities; Stream API reports — filtering, projection, flatMap, joins, sorting, grouping, set operations, aggregation, generation and laziness.
---

## Before You Start

You will write a model of a city transit network: stops, tram and bus lines, a departure timetable. On it you will practice everything the Java Collections Framework offers: from a custom iterator to finding the shortest route and Stream API reports.

```text
src/main/java/pl/mini/transit/
├── TransitDemo.java
├── model/      Stop, Line, LineType, Departure, Connection
├── iter/       Route, Iterators
├── network/    Network, PathFinder, Timetable, RecentSearches
├── report/     Reports
└── data/       DataLoader  (reads stops.csv, lines.csv, departures.csv from resources)
```

### Data

Create small CSV files yourself (at least 15 stops in 4 districts, 5 lines of which 2 are tram lines, and 10+ departures per line):

```text
stops.csv:      id;name;district          S01;Central Station;Center
lines.csv:      number;type;stops         T1;TRAM;S01,S02,S05,S07
departures.csv: line;stop;time            T1;S01;06:15
```

`model` holds records: `Stop(String id, String name, String district)`, `Line(String number, LineType type, List<String> stopIds)`, `Departure(String line, String stopId, LocalTime time)`.

> [!CAUTION]
> In `iter` you must not use collections to store "future" elements: iterators must be **lazy**. In `report` — Stream API only, no `for` loops.

## A Quick Theory Recap

```java
public Iterator<T> iterator() {
    return new Iterator<>() {
        int i = 0;                                  // the automaton's state
        public boolean hasNext() { return i < items.length; }
        public T next() {
            if (!hasNext()) throw new NoSuchElementException();
            return items[i++];
        }
    };
}
```

```java
map.computeIfAbsent(key, k -> new ArrayList<>()).add(value);   // a multimap
map.merge(word, 1, Integer::sum);                               // a counter
NavigableMap<LocalTime, X> t = new TreeMap<>();  t.ceilingKey(now);  t.tailMap(now, true);
```

```java
Map<String, Long> byDistrict = stops.stream()
    .collect(Collectors.groupingBy(Stop::district, TreeMap::new, Collectors.counting()));
```

## Stage 1: Iterators

### 1.1. Route — a Custom Iterable Collection

* `Route implements Iterable<Stop>` — the stops of one line in travel order. It is built from a `Line` (holding the stop ids) and a `Map<String, Stop>` (id → stop); it stores a `Stop[]`. `for (Stop s : route)` walks the stops from the first to the terminal one.
* `Route.insertAfter(String stopId, Stop newStop)` inserts `newStop` right after the stop with id `stopId` and increments the `modCount` counter.
* The iterator is **fail-fast**: changing the route during iteration → `ConcurrentModificationException` on the next `next()`.

**Reading:** [Iterators → A Custom Iterable Collection](#06-iterators/sec-6) · [Iterators → Iterable](#06-iterators/sec-1)

### 1.2. roundTrip — a State Machine

`Iterator<Stop> roundTrip()` with the states `FORWARD`, `BACKWARD`, `DONE` walks the route there and back without repeating the terminal stop:

```text
A B C  →  A B C B A
```

**Reading:** [Iterators → An Iterator as a State Machine](#06-iterators/sec-3)

### 1.3. Iterators — Generators and Lazy Composition

All methods are **lazy**: the next element is computed only on `next()`, there are no intermediate lists.

| Method | What it does |
| --- | --- |
| `Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last)` | yields departure times `first`, `first + headway`, … while not after `last`: `(06:00, 20 min, 07:00)` → `06:00 06:20 06:40 07:00` |
| `<T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p)` | yields only the elements of `src` for which `p` is true |
| `<T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f)` | yields `f(x)` for each element `x` of `src` |
| `<T> Iterator<T> take(Iterator<T> src, int n)` | yields the first `n` elements of `src` (or fewer if `src` is shorter) and reads no further from `src` |
| `<T> Stream<T> stream(Iterable<T> it)` | returns a stream of the elements of `it`: `StreamSupport.stream(it.spliterator(), false)` |

**Reading:** [Iterators → Generators without yield](#06-iterators/sec-4) · [Iterators → Lazy Composition of Iterators](#06-iterators/sec-5)

### 1.4. ListIterator

With a `ListIterator`, insert a service stop `"<id>-X"` after every stop of the `Old Town` district, then walk the list **in reverse order** (`hasPrevious`/`previous`).

**Reading:** [Iterators → ListIterator](#06-iterators/sec-8)

### CollectionsTest: Iterators

Create your own `CollectionsTest`:

| Test | What to check |
| --- | --- |
| `failFast()` | `insertAfter` while iterating a `Route` → `ConcurrentModificationException` |
| `roundTrip()` | the order `A B C B A` |
| `lazyPipeline()` | `take(map(schedule(...), f), 3)`, where `f` increments a counter: after iterating, the counter is exactly `3` |
| `removeWhileIterating()` | removing the `Center` stops with `for-each` + `list.remove` → `ConcurrentModificationException`; with `Iterator.remove()` and with `removeIf` — it works |

**Reading:** [Iterators → Fail-Fast Iterators](#06-iterators/sec-7)

## Stage 2: Collections

### 2.1. Network

`Network` is the transport network: stops, lines and links between neighbouring stops. Each query has its own structure:

| Structure | Purpose | Method |
| --- | --- | --- |
| `HashMap<String, Stop> stopsById` | looking a stop up by id | `Optional<Stop> stop(String id)` |
| `Map<String, Set<String>> linesByStop` | which lines pass through a stop (`computeIfAbsent` + `TreeSet`) | `Set<String> linesAt(String stopId)` — line numbers, sorted |
| `Map<String, List<Connection>> graph` | an adjacency list: `Connection(String to, String line, int minutes)` — to the neighbouring stop `to` by line `line` in `minutes` min | `List<Connection> connections(String stopId)` |
| `EnumMap<LineType, List<Line>>` | lines by type | `List<Line> linesOfType(LineType type)` |

`void addLine(Line line)` adds a line and updates **all** four structures.

**Reading:** [Collections → Typical Map Idioms](#06-collections/sec-3-h0) · [Collections → Requirements for Keys](#06-collections/sec-3-h1) · [Collections → Sets: Set](#06-collections/sec-4)

### 2.2. Timetable — Navigating a TreeMap

A `TreeMap<LocalTime, List<Departure>>` for every stop.

| Method | What it does | Requirements |
| --- | --- | --- |
| `List<Departure> next(String stopId, LocalTime from, int n)` | returns the `n` nearest departures from the stop **starting from** `from` inclusive; if fewer remain until the end of the day, it continues from the start of the day (the timetable is daily) | `tailMap(from, true)`, then `headMap` |
| `Optional<Departure> lastBefore(String stopId, LocalTime t)` | returns the last departure **strictly before** `t`, or `Optional.empty()` | `lowerEntry` (compare with `floorEntry`) |

**Reading:** [Collections → TreeMap and LinkedHashMap](#06-collections/sec-3-h3)

### 2.3. PathFinder

Both methods return a path — stop ids from `from` to `to` inclusive; if `to` is unreachable, an empty list.

| Method | What it does | Algorithm |
| --- | --- | --- |
| `List<String> fewestStops(String from, String to)` | the path with the fewest hops | BFS: an `ArrayDeque` as the queue + `HashMap<String, String> previous` to rebuild the path |
| `List<String> fastest(String from, String to)` | the path with the smallest total time (`Connection.minutes`) | Dijkstra: `PriorityQueue<Node>`, `record Node(String stop, int dist) implements Comparable<Node>`; stale entries are skipped |

**Reading:** [Collections → Other Collections: Queues, Stacks, Heaps](#06-collections/sec-5)

### 2.4. RecentSearches — Sequenced Collections of Java 21

Remembers the last 5 route searches (query → the `Route` found) in a `LinkedHashMap<String, Route>` (`SequencedMap`):

* a repeated search moves the entry to the end (`putLast`);
* the oldest one is removed (`pollFirstEntry`);
* `List<String> newestFirst()` returns the queries from the newest to the oldest — via `sequencedKeySet().reversed()`.

**Reading:** [Collections → Sequenced Collections (Java 21)](#06-collections/sec-3-h4)

### 2.5. Immutability and Utilities

* `Network.lines()` returns a live read-only view of the lines: it sees lines added later — `Collections.unmodifiableList(lines)`.
* `Network.snapshot()` returns an immutable copy of the lines as they are now — `List.copyOf(lines)`.
* Use `Collections.frequency`, `nCopies`, `shuffle(list, new Random(42))`, `max(coll, comparator)`, `binarySearch`, `disjoint`.

**Reading:** [Collections → Read-Only Views and Immutable Collections](#06-collections/sec-6) · [Collections → Collection Factory Methods](#06-collections/sec-7) · [Collections → The Collections Utility Class](#06-collections/sec-8)

### 2.6. ComplexityBench

A program with `main` that measures and prints a table for `N = 100_000`:

```text
operation          ArrayList   LinkedList   ArrayDeque
add to end              3 ms         5 ms         2 ms
add to front         1200 ms         4 ms         2 ms
get(i) in a loop        1 ms      9000 ms            -
```

For `get(i)` on a `LinkedList`, `N = 20_000` is enough.

**Reading:** [Collections → Operation Complexity](#06-collections/sec-5-h0) · [Collections → How HashMap Works](#06-collections/sec-3-h2)

### CollectionsTest: Collections

| Test | What to check |
| --- | --- |
| `mutableKey()` | a `MutableKey` class with `equals`/`hashCode` over a `name` field: after changing the `name` of a key in a `HashMap`, `get` returns `null` although `keySet()` contains it |
| `missingHashCode()` | the same without `hashCode`: a new key equal by `equals` is not found |
| `viewVsCopy()` | after adding a line, `lines()` sees the change, `snapshot()` does not; both → `UnsupportedOperationException` on `add` |
| `listOfNull()` | `List.of("a", null)` → `NullPointerException` |
| `recentSearches()` | 6 searches → 5 remain; a repeated search becomes the newest |

**Reading:** [Collections → Requirements for Keys](#06-collections/sec-3-h1) · [Collections → Read-Only Views and Immutable Collections](#06-collections/sec-6)

## Stage 3: Stream API

The `Reports` class — streams only, no loops.

### 3.1. Grouping and Sorting

| Method | Returns | Key operations |
| --- | --- | --- |
| `stopsPerDistrict()` | the number of stops in each district, districts alphabetically: `TreeMap<String, Long>` | `groupingBy` + `counting` |
| `busiestStops(int n)` | the `n` stops with the most departures; ties by name | `sorted(comparing(...).reversed().thenComparing(...))`, `limit` |
| `byType()` | line numbers split into tram (`true`) and other (`false`): `Map<Boolean, List<String>>` | `partitioningBy` |
| `transferStops()` | ids of stops served by ≥ 2 lines (transfer stops) | `groupingBy` + `filter` over entries |
| `lineLengths()` | line number → the number of its stops, in descending order (ties by number): `LinkedHashMap<String, Integer>` | `toMap(..., ..., merge, LinkedHashMap::new)` |

**Reading:** [Stream API → Grouping](#06-streams/sec-3-h4) · [Stream API → Sorting](#06-streams/sec-3-h3)

### 3.2. Projections and Sets

| Method | Returns | Key operations |
| --- | --- | --- |
| `stopNamesOfLine(String line)` | the line's stop names in route order | a "join" id → `Stop` through a map |
| `districtsOfType(LineType t)` | the `Set<String>` of districts a transport type serves | `filter`, `flatMap`, `map`, `toSet` |
| `commonStops(String a, String b)` | ids of stops served by both lines `a` and `b` | an "intersection" |
| `onlyBus()` | ids of stops served by some line but by no tram | a set "difference" |

**Reading:** [Stream API → Projection](#06-streams/sec-3-h1) · [Stream API → Joining](#06-streams/sec-3-h2) · [Stream API → Set Operations](#06-streams/sec-3-h5)

### 3.3. Aggregation and Generation

| Method | Returns | Key operations |
| --- | --- | --- |
| `headwayStats(String line, String stop)` | statistics (min, max, average, count) of the intervals in minutes between consecutive departures of the line from the stop: `IntSummaryStatistics` | `IntStream.range` over a sorted list |
| `firstAfter(String stop, LocalTime t)` | the first departure from the stop at `t` or later: `Optional<Departure>` | `filter` + `min` / `findFirst` |
| `earliestAndLatest()` | the earliest and the latest departure in the whole timetable: `record Span(LocalTime first, LocalTime last)` | `Collectors.teeing` |
| `totalMinutes(String line)` | the travel time along the line from the first to the terminal stop: number of hops × `LineType.minutesPerHop()` | `reduce` / `mapToInt().sum()` |
| `timeline(LocalTime from, LocalTime to, Duration step)` | the moments `from`, `from + step`, … while not after `to`: `List<LocalTime>` | `Stream.iterate(seed, hasNext, next)` |

**Reading:** [Stream API → Aggregation](#06-streams/sec-3-h8) · [Stream API → Generation](#06-streams/sec-3-h9)

### CollectionsTest: Streams

| Test | What to check |
| --- | --- |
| `streamIsLazy()` | a `peek` with a counter before `filter` in a chain ending with `findFirst`: the counter is smaller than the number of departures |
| `toListIsUnmodifiable()` | `Stream.toList().add(...)` → `UnsupportedOperationException`; the result of `Collectors.toList()` (in practice an `ArrayList`) accepts additions |
| `streamIsSingleUse()` | a second terminal operation → `IllegalStateException` |

Commit, tag it `lab18` and push.

**Reading:** [Stream API → Lazy Execution](#06-streams/sec-2) · [Stream API → Good Practices](#06-streams/sec-4)
