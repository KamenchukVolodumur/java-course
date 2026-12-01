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

### Route — a Custom Iterable Collection

* `Route implements Iterable<Stop>` is built from a `Line` and a `Map<String, Stop>`; it stores a `Stop[]`.
* The iterator is **fail-fast**: `Route` has a modification counter `modCount`, and the method `Route.insertAfter(String stopId, Stop newStop)` increments it. Changing the route during iteration → `ConcurrentModificationException` on the next `next()`.
* `Iterator<Stop> roundTrip()` — a **state machine** with the states `FORWARD`, `BACKWARD`, `DONE`: it walks the route there and back without repeating the terminal stop (`A B C B A`).

### Iterators — Generators and Lazy Composition

* `Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last)` — generates departure times on the fly without building a list.
* `<T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p)`, `<T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f)`, `<T> Iterator<T> take(Iterator<T> src, int n)`.
* ❓ Demonstrate laziness: wrap `schedule` in a `map` that prints to the console and call `take(..., 3)`. How many times did the `map` function run? Compare with the "collect a list first" approach.
* `<T> Stream<T> stream(Iterable<T> it)` via `StreamSupport.stream(it.spliterator(), false)`.

### Fail-fast and ListIterator

* ❓ Remove all stops of the `Center` district from an `ArrayList<Stop>` with `for-each` + `list.remove` — what happens? Rewrite it with `Iterator.remove()` and with `removeIf`.
* With a `ListIterator`, insert a technical stop `"<id>-X"` after every stop of the `Old Town` district and walk the list **in reverse order** (`hasPrevious`/`previous`).

## Stage 2: Collections (4 pts)

### Network

| Structure | Purpose |
| --- | --- |
| `HashMap<String, Stop> stopsById` | finding a stop by id |
| `Map<String, Set<String>> linesByStop` | which lines pass through a stop (`computeIfAbsent` + `TreeSet`) |
| `Map<String, List<Connection>> graph` | an adjacency list: `Connection(String to, String line, int minutes)` |
| `EnumMap<LineType, List<Line>>` | lines by type |

### Timetable — Navigating a TreeMap

* For every stop — a `TreeMap<LocalTime, List<Departure>>`.
* `List<Departure> next(String stopId, LocalTime from, int n)` — the n nearest departures **starting at** `from` (`tailMap(from, true)`); if there are fewer before the end of the day, continue from the start of the day (`headMap`).
* `Optional<Departure> lastBefore(String stopId, LocalTime t)` — via `floorEntry`/`lowerEntry`.
* ❓ Why a `TreeMap` here and not a `HashMap`? What is the complexity of `ceilingKey`?

### PathFinder

* `List<String> fewestStops(String from, String to)` — BFS with an `ArrayDeque` as the queue and a `HashMap<String, String> previous` to reconstruct the path.
* `List<String> fastest(String from, String to)` — Dijkstra's algorithm with a `PriorityQueue<Node>`, where `record Node(String stop, int dist) implements Comparable<Node>`. Stale entries in the queue are skipped.
* ❓ Why is `ArrayDeque` better than `Stack` and `LinkedList` as a stack and a queue?

### RecentSearches — Sequenced Collections of Java 21

* Keeps the last 5 route searches in a `LinkedHashMap<String, Route>` (a `SequencedMap`): a repeated search moves the entry to the end (`putLast`), the oldest one is removed (`pollFirstEntry`). The method `List<String> newestFirst()` uses `sequencedKeySet().reversed()`.

### Key Requirements

* ❓ Create a class `MutableKey` with a `name` field and `equals` and `hashCode` based on it. Put it into a `HashMap`, change `name` and try to find it. What happens? Then remove `hashCode` (keep only `equals`) — what changes? Explain how a `HashMap` finds a bucket and why long buckets have been turned into trees since Java 8.

### Immutability and Utilities

* `Network.lines()` returns `Collections.unmodifiableList(lines)`, and `Network.snapshot()` returns `List.copyOf(lines)`. ❓ Show that after adding a line to the network the first one "sees" the change and the second does not. What happens with `List.of("a", null)`?
* Use `Collections.frequency`, `Collections.nCopies`, `Collections.shuffle(list, new Random(42))`, `Collections.max(coll, comparator)`, `Collections.binarySearch`, `Collections.disjoint`.
* ❓ Fill in a complexity table (`get(i)`, `add` at the end, `add(0, x)`, `contains`, `remove(Object)`) for `ArrayList`, `LinkedList`, `HashSet`, `TreeSet`, `ArrayDeque`, `PriorityQueue`.

## Stage 3: Stream API (4 pts)

In the `Reports` class (streams only, no loops):

| Method | Returns | Key operations |
| --- | --- | --- |
| `stopsPerDistrict()` | `TreeMap<String, Long>` | `groupingBy` + `counting` |
| `busiestStops(int n)` | the n stops with the most departures, ties broken by name | `sorted(comparing(...).reversed().thenComparing(...))`, `limit` |
| `stopNamesOfLine(String line)` | the line's stop names in route order | a "join" id → `Stop` through a map |
| `districtsOfType(LineType t)` | a `Set<String>` of districts served by a transport type | `filter`, `flatMap`, `map`, `toSet` |
| `byType()` | `Map<Boolean, List<String>>` tram / other | `partitioningBy` |
| `transferStops()` | stops served by ≥ 2 lines | `groupingBy` + `filter` on entries |
| `commonStops(String a, String b)` | stops shared by two lines | an "intersection" operation |
| `onlyBus()` | stops without a tram | a set "difference" |
| `headwayStats(String line, String stop)` | `IntSummaryStatistics` of the intervals between departures (min) | `IntStream.range` over a sorted list |
| `firstAfter(String stop, LocalTime t)` | `Optional<Departure>` | `filter` + `min` / `findFirst` |
| `lineLengths()` | `Map<String, Integer>` in descending order of length | `toMap(..., ..., merge, LinkedHashMap::new)` |
| `earliestAndLatest()` | `record Span(LocalTime first, LocalTime last)` | `Collectors.teeing` |
| `totalMinutes(String line)` | the total travel time of a line | `reduce` / `mapToInt().sum()` |
| `timeline(LocalTime from, LocalTime to, Duration step)` | `List<LocalTime>` | `Stream.iterate(seed, hasNext, next)` |

❓ Laziness and good practices:

* Add `peek(s -> counter.incrementAndGet())` before the `filter` in `firstAfter` and explain why the counter is smaller than the number of departures.
* Why is `forEach(list::add)` on an external list bad style, while `toList()` is good? How does `Stream.toList()` differ from `Collectors.toList()`?
* What happens if you use a stream twice? Why will `parallel()` not help here?

Commit, tag it `lab18` and push.
