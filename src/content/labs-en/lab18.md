---
title: Lab 18: Collections — a City Transit Network
description: Custom Iterables and iterators as state machines, lazy generators and iterator composition, fail-fast and ListIterator; HashMap, TreeMap, LinkedHashMap and the sequenced collections of Java 21, key requirements, sets, ArrayDeque and PriorityQueue (BFS and Dijkstra), immutable collections and the Collections utilities; Stream API reports — filtering, projection, flatMap, joins, sorting, grouping, set operations, aggregation, generation and laziness.
---

## Before You Start

> [!NOTE]
> **Lectures:** 06.1 "Iterators", 06.2 "Collections", 06.3 "Stream API" · **Time:** 3 h · **Points:** 10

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

## Stage 1: Iterators (2 pts)

### 1.1. Route — a Custom Iterable Collection

* `Route implements Iterable<Stop>` is built from a `Line` and a `Map<String, Stop>`; it stores a `Stop[]`.
* `Route.insertAfter(String stopId, Stop newStop)` changes the route and increments the `modCount` counter.
* The iterator is **fail-fast**: changing the route during iteration → `ConcurrentModificationException` on the next `next()`.

### 1.2. roundTrip — a State Machine

`Iterator<Stop> roundTrip()` with the states `FORWARD`, `BACKWARD`, `DONE` walks the route there and back without repeating the terminal stop:

```text
A B C  →  A B C B A
```

### 1.3. Iterators — Generators and Lazy Composition

| Method | What it does |
| --- | --- |
| `Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last)` | generates departure times on the fly, with no list |
| `<T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p)` | |
| `<T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f)` | |
| `<T> Iterator<T> take(Iterator<T> src, int n)` | |
| `<T> Stream<T> stream(Iterable<T> it)` | `StreamSupport.stream(it.spliterator(), false)` |

### 1.4. ListIterator

With a `ListIterator`, insert a service stop `"<id>-X"` after every stop of the `Old Town` district, then walk the list **in reverse order** (`hasPrevious`/`previous`).

### CollectionsTest: Iterators

Create your own `CollectionsTest`:

| Test | What to check |
| --- | --- |
| `failFast()` | `insertAfter` while iterating a `Route` → `ConcurrentModificationException` |
| `roundTrip()` | the order `A B C B A` |
| `lazyPipeline()` | `take(map(schedule(...), f), 3)`, where `f` increments a counter: after iterating, the counter is exactly `3` |
| `removeWhileIterating()` | removing the `Center` stops with `for-each` + `list.remove` → `ConcurrentModificationException`; with `Iterator.remove()` and with `removeIf` — it works |

## Stage 2: Collections (4 pts)

### 2.1. Network

| Structure | Purpose |
| --- | --- |
| `HashMap<String, Stop> stopsById` | looking a stop up by id |
| `Map<String, Set<String>> linesByStop` | which lines pass through a stop (`computeIfAbsent` + `TreeSet`) |
| `Map<String, List<Connection>> graph` | an adjacency list: `Connection(String to, String line, int minutes)` |
| `EnumMap<LineType, List<Line>>` | lines by type |

### 2.2. Timetable — Navigating a TreeMap

A `TreeMap<LocalTime, List<Departure>>` for every stop.

| Method | Requirements |
| --- | --- |
| `List<Departure> next(String stopId, LocalTime from, int n)` | the n nearest **starting from** `from` (`tailMap(from, true)`); if fewer remain until the end of the day — continue from its start (`headMap`) |
| `Optional<Departure> lastBefore(String stopId, LocalTime t)` | via `floorEntry`/`lowerEntry` |

### 2.3. PathFinder

| Method | Algorithm |
| --- | --- |
| `List<String> fewestStops(String from, String to)` | BFS: an `ArrayDeque` as the queue + `HashMap<String, String> previous` to rebuild the path |
| `List<String> fastest(String from, String to)` | Dijkstra: `PriorityQueue<Node>`, `record Node(String stop, int dist) implements Comparable<Node>`; stale entries are skipped |

### 2.4. RecentSearches — Sequenced Collections of Java 21

The last 5 route searches in a `LinkedHashMap<String, Route>` (`SequencedMap`):

* a repeated search moves the entry to the end (`putLast`);
* the oldest one is removed (`pollFirstEntry`);
* `List<String> newestFirst()` — via `sequencedKeySet().reversed()`.

### 2.5. Immutability and Utilities

* `Network.lines()` → `Collections.unmodifiableList(lines)`.
* `Network.snapshot()` → `List.copyOf(lines)`.
* Use `Collections.frequency`, `nCopies`, `shuffle(list, new Random(42))`, `max(coll, comparator)`, `binarySearch`, `disjoint`.

### 2.6. ComplexityBench

A program with `main` that measures and prints a table for `N = 100_000`:

```text
operation          ArrayList   LinkedList   ArrayDeque
add to end              3 ms         5 ms         2 ms
add to front         1200 ms         4 ms         2 ms
get(i) in a loop        1 ms      9000 ms            -
```

For `get(i)` on a `LinkedList`, `N = 20_000` is enough.

### CollectionsTest: Collections

| Test | What to check |
| --- | --- |
| `mutableKey()` | a `MutableKey` class with `equals`/`hashCode` over a `name` field: after changing the `name` of a key in a `HashMap`, `get` returns `null` although `keySet()` contains it |
| `missingHashCode()` | the same without `hashCode`: a new key equal by `equals` is not found |
| `viewVsCopy()` | after adding a line, `lines()` sees the change, `snapshot()` does not; both → `UnsupportedOperationException` on `add` |
| `listOfNull()` | `List.of("a", null)` → `NullPointerException` |
| `recentSearches()` | 6 searches → 5 remain; a repeated search becomes the newest |

## Stage 3: Stream API (4 pts)

The `Reports` class — streams only, no loops.

### 3.1. Grouping and Sorting

| Method | Returns | Key operations |
| --- | --- | --- |
| `stopsPerDistrict()` | `TreeMap<String, Long>` | `groupingBy` + `counting` |
| `busiestStops(int n)` | the n stops with the most departures; ties by name | `sorted(comparing(...).reversed().thenComparing(...))`, `limit` |
| `byType()` | `Map<Boolean, List<String>>` tram / other | `partitioningBy` |
| `transferStops()` | stops served by ≥ 2 lines | `groupingBy` + `filter` over entries |
| `lineLengths()` | `Map<String, Integer>` in descending length order | `toMap(..., ..., merge, LinkedHashMap::new)` |

### 3.2. Projections and Sets

| Method | Returns | Key operations |
| --- | --- | --- |
| `stopNamesOfLine(String line)` | the line's stop names in route order | a "join" id → `Stop` through a map |
| `districtsOfType(LineType t)` | the `Set<String>` of districts a transport type serves | `filter`, `flatMap`, `map`, `toSet` |
| `commonStops(String a, String b)` | the stops two lines share | an "intersection" |
| `onlyBus()` | stops with no tram | a set "difference" |

### 3.3. Aggregation and Generation

| Method | Returns | Key operations |
| --- | --- | --- |
| `headwayStats(String line, String stop)` | `IntSummaryStatistics` of the intervals between departures (min) | `IntStream.range` over a sorted list |
| `firstAfter(String stop, LocalTime t)` | `Optional<Departure>` | `filter` + `min` / `findFirst` |
| `earliestAndLatest()` | `record Span(LocalTime first, LocalTime last)` | `Collectors.teeing` |
| `totalMinutes(String line)` | the total travel time along a line | `reduce` / `mapToInt().sum()` |
| `timeline(LocalTime from, LocalTime to, Duration step)` | `List<LocalTime>` | `Stream.iterate(seed, hasNext, next)` |

### CollectionsTest: Streams

| Test | What to check |
| --- | --- |
| `streamIsLazy()` | a `peek` with a counter before `filter` in a chain ending with `findFirst`: the counter is smaller than the number of departures |
| `toListIsUnmodifiable()` | `Stream.toList().add(...)` → `UnsupportedOperationException`; the result of `Collectors.toList()` (in practice an `ArrayList`) accepts additions |
| `streamIsSingleUse()` | a second terminal operation → `IllegalStateException` |

Commit, tag it `lab18` and push.
