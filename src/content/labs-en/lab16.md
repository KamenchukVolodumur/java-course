---
title: Lab 16: Creating Types — a Hotel Booking System
description: Classes, initialization order, Builder and immutable types; value objects as records; a sealed room hierarchy with an abstract class, overriding rules and member hiding; protected across packages; interfaces with default, static and private methods and their conflicts; enums with fields and constant-specific behavior, EnumSet and EnumMap; static, inner, local and anonymous classes; generics with bounds, recursive bounds, wildcards (PECS), type erasure and raw types.
---

## Before You Start

You will model the core of a hotel booking system. There are no complex algorithms here: what matters is **type design** — which members are `private` and which `protected`, where a record fits and where a class, where an interface and where an abstract class, and whether the generics are declared correctly.

```text
src/main/java/pl/mini/hotel/
├── HotelDemo.java
├── model/        Money, Guest, DateRange, GuestCard
├── rooms/        Room, SingleRoom, DoubleRoom, Suite
│   └── family/   FamilyRoom   (another package — to exercise protected)
├── pricing/      Season, Amenity, Billable, Discountable, PricingRule, Refundable
├── booking/      Hotel (with nested types), Booking, RefundableBooking
└── util/         Interval, Repository, Identifiable, Entity
src/test/java/pl/mini/hotel/
├── HotelTest.java            ← given
├── DesignTest.java           ← yours
└── rooms/RoomsTest.java      ← yours: tests that need access to protected members (2.4)
```

### Rules

* All fields are `private` (or `protected` if a comment justifies it). The exception is the `label` field in step 2.4: there `protected` is the point of the task.
* No setters at all: objects are either immutable or change only through domain methods (`checkIn`, `cancel`, ...).
* `HotelDemo` demonstrates every requirement.
* Pin down behavior that is easy to break (equality, hiding, the constructor trap, type erasure) with tests in `DesignTest`.

## A Quick Theory Recap

```java
public record Money(long cents, String currency) {
    public Money {                                     // compact constructor: validation
        if (cents < 0) throw new IllegalArgumentException("negative: " + cents);
        Objects.requireNonNull(currency);
    }
    public Money plus(Money o) { requireSame(o); return new Money(cents + o.cents, currency); }
}
```

```java
public sealed abstract class Room permits SingleRoom, DoubleRoom, Suite { ... }
public non-sealed class DoubleRoom extends Room { ... }       // can be extended further
public final class Suite extends Room { ... }
```

```java
// LocalDate implements Comparable<ChronoLocalDate>, not Comparable<LocalDate>!
record Interval<T extends Comparable<? super T>>(T from, T to) { ... }
static <T> void copy(List<? super T> dst, List<? extends T> src) { ... }   // PECS
```

## Stage 1: Classes and Value Objects

### Money — a Record

`record Money(long cents, String currency)` — an amount of money in cents (grosze) and a currency.

| Member | What it does | How / constraints |
| --- | --- | --- |
| compact constructor | validates the data: `cents < 0` or `currency == null` → `IllegalArgumentException` | |
| `static Money of(String amount, String currency)` | creates an amount from a string: `Money.of("12.50", "PLN")` → `cents = 1250` | via `BigDecimal`, no `double` |
| `Money plus(Money other)` | returns a **new** amount `this + other`; different currencies → `IllegalArgumentException` | |
| `Money minus(Money other)` | returns a **new** amount `this − other`; different currencies or a result < 0 → `IllegalArgumentException` | |
| `Money times(double factor)` | returns the amount multiplied by `factor`, rounded to a cent: `Money.of("10.00", "PLN").times(1.35)` → `13.50 PLN` | `HALF_EVEN` rounding |
| `toString()` | the amount with two decimal places and the currency: `12.50 PLN` | |

**Reading:** [Value Objects → Records](#04-value-semantics/sec-1) · [Records → The Compact Constructor](#05-records/sec-1-h0) · [Primitive Types → BigDecimal and BigInteger](#03-primitive-types/sec-2)

### DateRange — a Record

`DateRange(LocalDate from, LocalDate to)` — a stay `[from, to)`: the guest arrives on `from` and leaves on `to`.

* compact constructor: `from` not before `to` → `IllegalArgumentException`;
* `long nights()` — the number of nights: 1 to 4 March → `3`;
* `boolean overlaps(DateRange other)` — `true` if the two stays share at least one night. Stays that only touch (`[1, 3)` and `[3, 5)`) do **not** overlap.

**Reading:** [Value Objects → Records](#04-value-semantics/sec-1) · [Records → The Compact Constructor](#05-records/sec-1-h0)

### Guest — a Class with a Builder

| Fields | |
| --- | --- |
| required | `firstName`, `lastName`, `email` |
| optional | `phone`, `nationality`, `vip`, `notes` (a list of strings) |

* A private constructor + a static nested `Guest.Builder` with fluent methods.
* `build()` checks the required fields: `IllegalStateException("missing: email")`.
* The class is immutable: `final` fields, `List.copyOf(notes)`, getters and no setters.
* Every guest gets a unique `id` from a **static** counter.

**Reading:** [Classes → Creating Objects with Many Parameters](#04-classes/sec-7) · [Nested Types → Static Nested Classes](#04-nested-types/sec-1)

### Initialization Order

Create a separate `InitOrder` class (not `Guest`) with a static block, a field initializer, an instance block and a constructor. Each appends its label to `static List<String> LOG`: `static block`, `field init`, `instance block`, `constructor`.

**Reading:** [Classes → Initializer Blocks and Initialization Order](#04-classes/sec-4) · [Inheritance → Initialization Order](#04-inheritance/sec-6-h0)

### DesignTest: Values

| Test | What to check |
| --- | --- |
| `moneyIsAValue()` | `Money.of("10.00", "PLN")` and `Money.of("10", "PLN")` — `assertEquals` and `assertNotSame`; the same `hashCode` |
| `moneyAsMapKey()` | a `HashMap<Money, String>`: `put` with one instance, `get` with another, equal one |
| `guestIsImmutable()` | changing the list passed to `notes(...)` does not affect the guest; `g.notes().add(...)` → `UnsupportedOperationException` |
| `initOrder()` | after two `new InitOrder()` calls `LOG` equals `[static block, field init, instance block, constructor, field init, instance block, constructor]` |

> **Note:** create `InitOrder` only in this test. The static block runs once per JVM run: if another test has already loaded the class, `LOG` will be different.

**Reading:** [Value Objects → Identity and Value](#04-value-semantics/sec-0) · [Classes → Immutable Classes](#04-classes/sec-8)

## Stage 2: Inheritance and a Sealed Hierarchy

```text
Room (sealed, abstract)
├── SingleRoom (final)
├── DoubleRoom (non-sealed) ── FamilyRoom   (package rooms.family)
└── Suite (final)
```

### 2.1. Room

* Fields `private final String number`, `private final int capacity`.
* A `protected Room(String number, int capacity)` constructor: a blank number or `capacity <= 0` → `IllegalArgumentException`.
* `protected abstract Money baseNightlyPrice()` — the nightly price of the room type: `SingleRoom` 200 PLN, `DoubleRoom` 320 PLN, `FamilyRoom` 400 PLN, `Suite` 750 PLN.
* A **template method** `public final Money priceFor(DateRange range, Season season)` — returns the price of the stay: base price × number of nights × the season multiplier. For example, a `DoubleRoom` for 2 nights in `HIGH` → `320 × 2 × 1.35 = 864.00 PLN`.

**Reading:** [Inheritance → Abstract Classes](#04-inheritance/sec-3) · [Inheritance → final and sealed](#04-inheritance/sec-5)

### 2.2. protected Across Packages

* `protected String describeExtras()` in `Room` returns `""` — the room's extras as text. It is overridden by:
  * `Suite` — `"butler"` if there is a butler, otherwise `""`;
  * `FamilyRoom` — calls `super.describeExtras()` and appends `"cots: 2"`.

  `SingleRoom` and `DoubleRoom` do not override it.
* `FamilyRoom` lives in another package (`rooms.family`). This is allowed because `DoubleRoom` is `non-sealed`.

**Experiment.** A subclass cannot reach a `protected` member declared in another package through just any reference. In `FamilyRoom` add a method that calls `describeExtras()` in three ways:

| Call inside `FamilyRoom` | Compiles? | Why |
| --- | --- | --- |
| `super.describeExtras()` or `this.describeExtras()` | yes | a call on the subclass's own object |
| `new FamilyRoom("402").describeExtras()` | yes | the reference has the subclass's own type, `FamilyRoom` |
| `Room other = new SingleRoom("101"); other.describeExtras();` | **no** | from another package a `protected` member is reachable only through a reference of the subclass's type, not `Room` |

Leave the line that does not compile commented out, with an explanation.

**Reading:** [Access Modifiers → The Peculiarities of protected](#04-access-modifiers/sec-1)

### 2.3. A Covariant Return Type

`Room copyWithNumber(String number)` in `Room` returns a copy of the room of the same type with the same parameters but a different room number (`new Suite("301", true).copyWithNumber("302")` — suite `302` with a butler); `Suite` overrides it with the return type `Suite`. Check: `Suite s2 = suite.copyWithNumber("502");` compiles without a cast.

**All four** classes override the method, each with its own return type: `SingleRoom`, `DoubleRoom`, `FamilyRoom`, `Suite`. The compiler will not force `FamilyRoom` to do it, since it already inherits an implementation from `DoubleRoom`. But without its own version, a copy of a family room becomes a plain `DoubleRoom`.

**Reading:** [Inheritance → Overriding Rules](#04-inheritance/sec-2-h0)

### 2.4. Hiding

The point of this step is to see that fields and static methods are **not overridden but hidden**. For an ordinary method, the **actual object** picks the version at run time. For a field or a `static` method, the **type of the variable**, known at compile time, picks it.

Add one member of each kind to `Room` and `Suite`:

| Member | In `Room` | In `Suite` | What it is |
| --- | --- | --- | --- |
| `public static String kind()` | returns `"room"` | returns `"suite"` | hiding a static method; you cannot put `@Override` on it — that is a compile error |
| field `protected String label` | initialized to one value, e.g. `"room label"` | its **own** field with the same name and a different value, e.g. `"suite label"` | hiding a field: a `Suite` object now has **two** `label` fields |
| `toString()` | — (inherited from `Object` or its own) | overridden, e.g. `"Suite 501"` | ordinary overriding — for contrast |

Expected behaviour for `Room r = new Suite("501", true);`:

| Expression | Result | Why |
| --- | --- | --- |
| `r.label` | `"room label"` | the field is chosen by the variable's type (`Room`) |
| `((Suite) r).label` | `"suite label"` | the same object, but the expression has type `Suite` |
| `r.kind()` | `"room"` | a static method is chosen by the variable's type, not by the object (the compiler warns that a static method should not be called this way) |
| `r.toString()` | the `Suite` version | an ordinary method is chosen by the actual object |

> **Note:** `label` is `protected`, so `r.label` compiles only in the `pl.mini.hotel.rooms` package or in a subclass. Put the `hiding()` test in `src/test/java/pl/mini/hotel/rooms/RoomsTest.java`.

**Reading:** [Inheritance → Hiding Members](#04-inheritance/sec-4)

### 2.5. The Constructor Trap

This step shows why a constructor must not call methods that can be overridden. A `FamilyRoom` object is built top-down: the `Room` constructor runs first, and the fields of `FamilyRoom` are initialized only **after** it. If the `Room` constructor calls an overridden method, that method sees the subclass's fields still at their zero values.

1. **Reproduce the bug.**
   * In `FamilyRoom` replace the fixed string `"cots: 2"` with a field `private int cots = 2;` and use it in `describeExtras()`: `... + "cots: " + cots`.
   * In `Room` add a field `private final String extrasAtCreation`, which the constructor fills by calling `describeExtras()`, and a method `String extrasAtCreation()` that returns the field.
   * Do **not** make `cots` `final`. `private final int cots = 2` is a compile-time constant: the compiler inlines `2`, and the trap does not fire.
2. **Test the bug.** `new FamilyRoom("401").extrasAtCreation()` contains `cots: 0`, not `cots: 2`. The test passes — it pins down that the bug is real.
3. **Fix it.** Remove the `extrasAtCreation` field and the `describeExtras()` call from the `Room` constructor. The `extrasAtCreation()` method now simply returns `describeExtras()` at call time, when the object is fully built.
4. **Update the test.** The same call must now contain `cots: 2`.

**Reading:** [Inheritance → Constructors and Initialization Order](#04-inheritance/sec-6)

### 2.6. summary(Room)

`String summary(Room r)` in `HotelDemo` returns a short description of the room, a different one for each of the four types; a suite with a butler gets its own description. The format is up to you, e.g. `"single 101"`, `"family 401"`, `"suite 501 with butler"`.

Write two methods with the same behavior:

| Method | How | Watch out for |
| --- | --- | --- |
| `summaryInstanceof(Room r)` | a chain of `if`s with pattern `instanceof`: `if (r instanceof Suite s && s.hasButler())` | check `FamilyRoom` **before** `DoubleRoom`, because a family room is also a `DoubleRoom`. You need a `throw` at the end: the compiler does not know every case is covered |
| `summary(Room r)` | a pattern `switch` **without** `default` | `sealed` guarantees exhaustiveness: cases for `SingleRoom`, `DoubleRoom` and `Suite` are enough. A suite with a butler is `case Suite s when s.hasButler()` before `case Suite s`. `case FamilyRoom` must come **before** `case DoubleRoom`, otherwise it is a compile error: the earlier case dominates the later one |

**Reading:** [Pattern Matching → Exhaustiveness and Sealed Hierarchies](#05-pattern-matching/sec-5) · [Inheritance → The instanceof Operator](#04-inheritance/sec-1-h0)

### DesignTest: Inheritance

| Test | What to check |
| --- | --- |
| `hiding()` | every row of the table in step 2.4 for `Room r = new Suite(...)`: `r.label` and `r.kind()` are the `Room` versions, `((Suite) r).label` is the `Suite` version, `r.toString()` is the `Suite` version. The test goes in `RoomsTest` (package `pl.mini.hotel.rooms`) |
| `constructorTrap()` | from step 2.5 |
| `summaryIsExhaustive()` | `summary` and `summaryInstanceof` for each of the four room types and for a suite with a butler; both methods give the same result |

**Reading:** [Inheritance → Polymorphism](#04-inheritance/sec-1) · [Inheritance → Virtual Methods](#04-inheritance/sec-2)

## Stage 3: Interfaces and Enums

### 3.1. Season

`enum Season { LOW(0.8), MID(1.0), HIGH(1.35); }` — a `multiplier` field, a constructor and `static Season of(LocalDate date)`:

| Period | Season |
| --- | --- |
| June–August, 20.12–10.01 | `HIGH` |
| November, March | `LOW` |
| the rest | `MID` |

**Reading:** [Enumerations (enum) → Fields, Constructors and Methods](#04-enums/sec-2) · [Enumerations (enum) → Enums in switch](#04-enums/sec-4)

### 3.2. Amenity

`enum Amenity { WIFI, PARKING, BREAKFAST, SPA }` with an abstract `Money dailyCost()`. Each constant implements it **in its own body** (WIFI — 0, PARKING — 30, BREAKFAST — 45, SPA — 120 PLN a day).

A room has a set of amenities, `EnumSet<Amenity> amenities`. How a room gets it:

* in `Room` — a field `private final EnumSet<Amenity> amenities` and a second constructor `protected Room(String number, int capacity, EnumSet<Amenity> amenities)` that stores a **copy** of the set (`EnumSet.copyOf`). The existing constructor delegates to it with `EnumSet.noneOf(Amenity.class)`;
* every subclass gets an extra constructor that takes the set, e.g. `new SingleRoom("101", EnumSet.of(WIFI, SPA))`;
* the `amenities()` getter returns a copy, so the set cannot be changed from outside.

Add to `Room`:

| Method | What it does | Via |
| --- | --- | --- |
| `EnumSet<Amenity> missingAmenities()` | returns the amenities the room does **not** have: a room with `{WIFI, SPA}` → `[PARKING, BREAKFAST]` | `EnumSet.complementOf` |
| `static EnumSet<Amenity> paidAmenities()` | returns all paid amenities: `[PARKING, BREAKFAST, SPA]` | `EnumSet.range(PARKING, SPA)` |
| a room without amenities | has an empty set, not `null` | `EnumSet.noneOf` |

**Reading:** [Enumerations (enum) → Constant-Specific Behavior](#04-enums/sec-3) · [Enumerations (enum) → Sets of Flags: EnumSet](#04-enums/sec-5)

### 3.3. Occupancy

`Map<Season, Integer> occupancy()` in `Hotel` returns how many bookings fall in each season (by the arrival day). The result is an `EnumMap<Season, Integer>`.

* It counts the `Hotel.Reservation`s made through `book(...)` (step 4.1).
* A season with no bookings is **absent** from the result (not `0`): one booking in July → `{HIGH=1}`.

**Reading:** [Enumerations (enum) → EnumMap](#04-enums/sec-6)

### 3.4. The Billable and Discountable Interfaces

```java
interface Billable {
    Money total();
    default String describe() { return "total " + total(); }
    static Billable of(Money m) { ... }
    private ... // a formatting helper
}
interface Discountable {
    int discountPercent();
    default String describe() { ... }
}
```

* `Billable.describe()` returns `"total 810.00 PLN"`; `Billable.of(m)` creates a `Billable` whose `total()` is `m`.
* `Discountable.describe()` returns `"discount 10%"`.
* `Booking.total()` — the room price for the stay (the season of the arrival day) minus the discount: a `SingleRoom`, 3 nights in July, 10% off → `729.00 PLN`.

`Booking implements Billable, Discountable` — two `describe()` methods clash. `Booking.describe()` must return both parts: `"total 729.00 PLN; discount 10%"`. Combine them via `Billable.super.describe()` and `Discountable.super.describe()`.

**Reading:** [Interfaces → Default Methods](#04-interfaces/sec-2) · [Interfaces → Default Method Conflicts](#04-interfaces/sec-2-h0)

### 3.5. PricingRule

```java
@FunctionalInterface
interface PricingRule {
    Money apply(Money price, Booking b);
    default PricingRule andThen(PricingRule next) { ... }
}
```

`apply` returns the price after the rule is applied to booking `b`. `andThen(next)` returns a rule that applies `this` first and then `next` to the already changed price.

Chain the rules "−10% for VIPs" and "−15% for 7+ nights": for a VIP staying a week, a price of 1000 PLN → `765.00 PLN`; for a regular guest staying 2 nights it is unchanged.

* Write the rules as lambdas in `HotelDemo`.
* "VIP" is `b.guest().vip()`; "7+ nights" is `b.range().nights() >= 7`.
* When its condition does not hold, a rule returns the price unchanged.

**Reading:** [Interfaces → Marker and Functional Interfaces](#04-interfaces/sec-5) · [Functional Interfaces and Lambdas → Function Composition](#05-functional-interfaces/sec-2)

### 3.6. Refundable

A marker interface `Refundable` in the `pricing` package — it has no methods at all. It only marks a booking for which the guest gets all the money back.

* Create `RefundableBooking extends Booking implements Refundable` in the `booking` package. It overrides nothing; it only carries the mark.
* `Money Booking.cancel()` returns the amount the guest gets back on cancellation: the full `total()` if `this instanceof Refundable`, and 50% of `total()` for a plain `Booking`.

**Reading:** [Interfaces → Marker and Functional Interfaces](#04-interfaces/sec-5)

### DesignTest: Enums

| Test | What to check |
| --- | --- |
| `enumBasics()` | `Amenity.valueOf("SPA")`, `values().length`, `SPA.name()`, `SPA.ordinal()`; `valueOf("spa")` → `IllegalArgumentException` |
| `enumSets()` | `missingAmenities()` and `paidAmenities()` for a concrete room |
| `describeConflict()` | `booking.describe()` contains both parts |
| `refund()` | the full and the partial cancellation amount |

**Reading:** [Enumerations (enum) → Built-in Methods](#04-enums/sec-1)

## Stage 4: Nested Types and Generics

### 4.1. Hotel — Four Kinds of Nested Classes

| Kind | Class | What for | Requirements |
| --- | --- | --- | --- |
| static nested | `Hotel.Floor(int number, List<Room> rooms)` | a floor and its rooms; `List<Floor> floors()` groups rooms by the first digit of the room number, rooms on a floor are sorted | a record, needs no `Hotel` instance |
| inner | `Hotel.Reservation` | a guest's booking of a room for a stay; `toString` contains the hotel's name | `toString` uses `Hotel.this.name` |
| local | `class Candidate implements Comparable<Candidate>` in `findAvailable(DateRange range, int guests)` | `findAvailable` returns the rooms free for that stay with capacity ≥ `guests`, cheapest first | sorts by price; captures the effectively final `range` |
| anonymous | a `Comparator<Room>` by room number | the order of rooms in `floors()` | then replace it with `Comparator.comparing` |

`Reservation book(Guest guest, String roomNumber, DateRange range)` books a room and returns the reservation. An unknown room → `IllegalArgumentException`; the room is already taken for an overlapping stay → `IllegalStateException`.

**Reservation and Booking are different things.** A `Reservation` is an entry in the hotel's register: who, which room, which dates. `book(...)` returns it; room availability is checked against reservations (`book`, `findAvailable`), and `occupancy()` counts them. The `Booking` from stage 3 is a bill: the price, the discount, the refund. It has nothing to do with `Hotel`.

Details:

* `Reservation` has `guest`, `room`, `range` fields and getters. `toString()` → `"Grand: 101 for Ann Smith 2025-07-01..2025-07-04"`, where `Grand` is the hotel's name (`Hotel.this.name`).
* `addRoom(Room room)` adds a room to the hotel; `book` finds a room by `number()`.
* A room is free for a stay if none of its reservations overlaps that stay (`DateRange.overlaps`).
* `findAvailable` sorts rooms by the price `room.priceFor(range, Season.of(range.from()))`. The local class `Candidate` holds a room and computes this price using the captured `range`; `compareTo` compares the prices in cents (`cents()`).
* The anonymous `Comparator`: write it first and make sure `floors()` works. Then replace it with `Comparator.comparing(Room::number)` and keep the anonymous version next to it in a comment.

In `HotelDemo` create a `Reservation` from outside with `hotel.new Reservation(...)`. `HotelDemo` lives in another package, so the `Reservation` constructor must be `public`. Such a reservation does not go into the hotel's register — it only demonstrates the syntax.

**Reading:** [Nested Types → Static Nested Classes](#04-nested-types/sec-1) · [Nested Types → Inner Classes](#04-nested-types/sec-2) · [Nested Types → Local Classes](#04-nested-types/sec-3) · [Nested Types → Anonymous Classes](#04-nested-types/sec-4)

### 4.2. Repository

```java
interface Identifiable<ID extends Comparable<ID>> { ID id(); }

class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>> {
    void save(T item);                      // store; saving again with the same id replaces the element
    Optional<T> findById(ID id);            // the element with this id or Optional.empty()
    List<T> findAll(Predicate<? super T> filter);   // all elements that match filter
    List<T> sorted();                       // all elements by ascending id
}
```

An in-memory store of objects with an id. Use it for guests and rooms. For that, both classes must implement `Identifiable`:

| Class | Declaration | `id()` returns |
| --- | --- | --- |
| `Guest` | `implements Identifiable<Long>` | the `id` from the counter (stage 1) |
| `Room` | `implements Identifiable<String>` | `number()` |

> **Trap:** in the starter `Guest.id()` returns `long`, while `Identifiable<Long>.id()` returns `Long`. The primitive `long` is not a subtype of `Long`, so this override does not compile. Change the return type of `Guest.id()` to `Long`.

**Reading:** [Generics → Generic Classes](#04-generics/sec-2) · [Generics → Bounded Types](#04-generics/sec-4)

### 4.3. Interval and Generic Methods

| Declaration | What it does | Requirements |
| --- | --- | --- |
| `record Interval<T extends Comparable<? super T>>(T from, T to)` | a range `[from, to)` of any comparable values. `contains(T v)` — `true` if `from ≤ v < to`; `overlaps(Interval<T> other)` — `true` if the ranges share a part (touching ends does not count) | must work with `LocalDate` |
| `static <T extends Comparable<? super T>> T max(Collection<? extends T> items)` | returns the largest element of the collection: `max(List.of(3, 9, 4))` → `9`; an empty collection → `NoSuchElementException` | |
| `static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src)` | adds all elements of `src` to `dst` | PECS |

**Reading:** [Generics → Generic Methods](#04-generics/sec-3) · [Generics → The PECS Rule](#04-generics/sec-7-h2)

### 4.4. A Recursive Bound

`abstract class Entity<SELF extends Entity<SELF>>` is a base class for entities with notes:

* a field `private final List<String> notes` and a `notes()` getter that returns an unmodifiable copy;
* `protected abstract SELF self()` — the subclass returns `this` typed as itself;
* `SELF withNote(String note)` adds a note to **this same** entity and returns `self()`, i.e. the concrete subtype. That is why calls can be chained.

Create a subclass `GuestCard extends Entity<GuestCard>` in the `model` package — a guest card with a `Guest guest` field and a method that `Entity` does not have, e.g. `boolean isVip()`. The chain `card.withNote("x").withNote("y").isVip()` compiles without casts. That is exactly what the recursive bound shows: without it, `withNote` would return `Entity`, and `isVip()` would not be available.

**Reading:** [Generics → Recursive Bounds](#04-generics/sec-5)

### DesignTest: Generics

| Test | What to check |
| --- | --- |
| `intervalOfDates()` | `Interval<LocalDate>`: `contains`, `overlaps` |
| `transferPecs()` | `List<Suite>` → `List<Room>` and → `List<Object>` |
| `selfType()` | `GuestCard`: `withNote(...).withNote(...)` returns a `GuestCard`, and both notes are in `notes()` |
| `rawTypeHeapPollution()` | `List<String> strings = new ArrayList<>(); List raw = strings; raw.add(42);` — the add succeeds (only a compiler warning), while `String s = strings.get(0)` throws `ClassCastException` |
| `erasure()` | `new ArrayList<String>().getClass() == new ArrayList<Integer>().getClass()` |

**Reading:** [Generics → Invariance](#04-generics/sec-6) · [Generics → Type Erasure](#04-generics/sec-8)

### 4.5. Modules (Bonus)

Add a `module-info.java` that exports only `pl.mini.hotel.booking` and `pl.mini.hotel.model`. Make sure another module cannot see the `public` classes of `pl.mini.hotel.rooms`.

How to check:

* the simplest way — build the jar (`mvn package`) and run `jar --describe-module --file target/<name>.jar`: the `exports` lines must list only two packages;
* the full check — a separate Maven module that `requires` yours. In it, `import pl.mini.hotel.rooms.Room;` does not compile, even though the class is `public`.

Commit, tag it `lab16` and push.

**Reading:** [Access Modifiers → Modules — Library-Level Encapsulation](#04-access-modifiers/sec-3) · [Modules and Class Loaders → JPMS Modules](#08-modules-classloaders/sec-6)
