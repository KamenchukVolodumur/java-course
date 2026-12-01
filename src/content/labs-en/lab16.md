---
title: Lab 16: Creating Types — a Hotel Booking System
description: Classes, initialization order, Builder and immutable types; value objects as records; a sealed room hierarchy with an abstract class, overriding rules and member hiding; protected across packages; interfaces with default, static and private methods and their conflicts; enums with fields and constant-specific behavior, EnumSet and EnumMap; static, inner, local and anonymous classes; generics with bounds, recursive bounds, wildcards (PECS), type erasure and raw types.
---

## Before You Start

> [!NOTE]
> **Lectures:** 04.1 "Classes", 04.2 "Inheritance", 04.3 "Value Objects", 04.4 "Access Modifiers", 04.5 "Interfaces", 04.6 "Enums", 04.7 "Nested Types", 04.8 "Generics" · **Time:** 3 h · **Points:** 10

You will model the core of a hotel booking system. There are no tricky algorithms here: what is graded is the **type design** — which members are `private` and which are `protected`, where a record fits and where a class does, where an interface is right and where an abstract class is, and whether the generics are declared correctly.

```text
src/main/java/pl/mini/hotel/
├── HotelDemo.java
├── model/        Money, Guest, DateRange, Stay
├── rooms/        Room, SingleRoom, DoubleRoom, Suite
│   └── family/   FamilyRoom   (another package — to check protected)
├── pricing/      Season, Amenity, Billable, Discountable, PricingRule
├── booking/      Hotel (with nested types), Booking
└── util/         Interval, Repository, Identifiable, Entity
```

### Rules

* All fields are `private` (or `protected` if justified in a comment).
* There are no setters at all: objects are either immutable or change only through domain methods (`checkIn`, `cancel`, ...).
* `HotelDemo` demonstrates every requirement; ❓ questions go into `NOTES.md`.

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
public non-sealed class DoubleRoom extends Room { ... }       // may be extended further
public final class Suite extends Room { ... }
```

```java
// LocalDate implements Comparable<ChronoLocalDate>, not Comparable<LocalDate>!
record Interval<T extends Comparable<? super T>>(T from, T to) { ... }
static <T> void copy(List<? super T> dst, List<? extends T> src) { ... }   // PECS
```

## Stage 1: Classes and Value Objects (2 pts)

### Money and DateRange — records

* `Money(long cents, String currency)` — validation in the compact constructor, a factory `Money.of("12.50", "PLN")` (via `BigDecimal`, no `double`), `plus`, `minus` (a result < 0 → exception), `times(double factor)` with `HALF_EVEN` rounding, `toString()` → `12.50 PLN`. Different currencies → `IllegalArgumentException`.
* `DateRange(LocalDate from, LocalDate to)` — `from < to`, `long nights()`, `boolean overlaps(DateRange other)`.

❓ Explain why `Money.of("10.00", "PLN").equals(Money.of("10", "PLN"))` is `true` while `==` between them is `false`, and why value equality matters for `Money`. Which JDK classes are value-based (`LocalDate`, `Integer`, `Optional`, ...) and why must they not be used with `synchronized` or compared with `==`?

### Guest — a Class with a Builder

A guest has the required `firstName`, `lastName`, `email` and the optional `phone`, `nationality`, `vip`, `notes` (a list of strings).

* A private constructor, a static nested class `Guest.Builder` with fluent methods and `build()`, which checks the required fields (`IllegalStateException("missing: email")`).
* The class is immutable: `final` fields, `List.copyOf(notes)` (a defensive copy), getters without setters.
* Every guest gets a unique `id` from a **static** counter.

### Initialization Order

Add to `Guest` a static block, an instance initializer block, a field initializer and a constructor, each printing a line (`static block`, `field init`, `instance block`, `constructor`). ❓ Predict the output for creating two guests and check it. Then remove these lines from the final version.

❓ Why must `finalize()` not be used to release resources and what replaces it (one sentence, details in Lab 17)?

## Stage 2: Inheritance and a Sealed Hierarchy (3 pts)

```text
Room (sealed, abstract)
├── SingleRoom (final)
├── DoubleRoom (non-sealed) ── FamilyRoom
└── Suite (final)
```

* `Room` has `private final String number`, `private final int capacity` and `protected Room(String number, int capacity)` with validation.
* An abstract `protected abstract Money baseNightlyPrice()` and a **template method** `public final Money priceFor(DateRange range, Season season)` = base price × nights × season multiplier.
* A `protected` method `Room.describeExtras()` (returns `""`) is overridden by subclasses. `FamilyRoom` lives in **another** package (`rooms.family`) — that is allowed because `DoubleRoom` is `non-sealed`. ❓ Show that `FamilyRoom` may call `super.describeExtras()` and `this.describeExtras()`, but **not** `someOtherRoom.describeExtras()` on an arbitrary `Room`, and that `HotelDemo` cannot call it at all. Explain this `protected` rule.
* `Suite` overrides the method `Room copyWithNumber(String number)` with the **covariant** return type `Suite`.
* ❓ Overriding rules: try (and comment out with an explanation) in a subclass to (a) narrow the visibility `public` → `protected`, (b) add `throws Exception` to a method without `throws`, (c) override a `static` method. What does the compiler say in each case?
* Hiding: declare `public static String kind()` in both `Room` and `Suite`, and a field `protected String label = "room"` in both. Show that for `Room r = new Suite(...)` the call `r.kind()` and `r.label` use the `Room` version, while `r.toString()` uses the `Suite` one.
* The constructor trap: if `Room`'s constructor calls the overridable `describeExtras()` and `FamilyRoom` uses its own field there — what gets printed? ❓ Demonstrate the `null`/`0` and fix it (make the method `final`/`private` or call it after construction).
* `String summary(Room r)` in `HotelDemo` — with a pattern `instanceof` (`if (r instanceof Suite s && s.hasButler())`) and with an exhaustive `switch` **without** `default` (thanks to `sealed`).

## Stage 3: Interfaces and Enums (2 pts)

### enum

* `enum Season { LOW(0.8), MID(1.0), HIGH(1.35); }` — a `multiplier` field, a constructor, a static method `Season of(LocalDate date)` (June–August and 20.12–10.01 are HIGH, November and March are LOW, the rest MID).
* `enum Amenity { WIFI, PARKING, BREAKFAST { ... }, SPA { ... } }` — an abstract method `Money dailyCost()`, every constant implements it **in its own body** (WIFI — 0, BREAKFAST — 45 PLN, etc.).
* A room has an `EnumSet<Amenity> amenities`. Show `EnumSet.of`, `EnumSet.range`, `EnumSet.complementOf` ("what the room lacks"), `EnumSet.noneOf`.
* `Hotel` tracks occupancy in an `EnumMap<Season, Integer>`. ❓ Why are `EnumSet` and `EnumMap` more efficient than `HashSet`/`HashMap` with the same keys?
* Use `values()`, `valueOf("SPA")`, `ordinal()`, `name()`, and explain why `ordinal()` must not be stored in a database.

### Interfaces

* `interface Billable { Money total(); default String describe() { return "total " + total(); } static Billable of(Money m) { ... } }` — with a **static** factory and a `private` formatting helper.
* `interface Discountable { int discountPercent(); default String describe() { ... } }`.
* `Booking implements Billable, Discountable` — a conflict of two `describe()` methods: resolve it by combining both through `Billable.super.describe()` and `Discountable.super.describe()`.
* `@FunctionalInterface interface PricingRule { Money apply(Money price, Booking b); default PricingRule andThen(PricingRule next) { ... } }` — rules like "−10% for VIPs" and "−15% for 7+ nights" are composed into a chain.
* A marker interface `Refundable` for bookings that can be cancelled for free. ❓ How is it better or worse than an annotation `@Refundable`? When would you choose an abstract class instead of an interface?

## Stage 4: Nested Types and Generics (3 pts)

### Hotel — Four Kinds of Nested Classes

* A **static nested** `Hotel.Floor(int number, List<Room> rooms)` — a record that does not need a `Hotel` instance.
* An **inner** class `Hotel.Reservation` — has access to the hotel's private fields (`Hotel.this.name` in `toString`). It is created inside `Hotel.book(...)`; from the outside — ❓ show the syntax `hotel.new Reservation(...)` and explain why an inner class can cause a memory leak.
* A **local** class inside `List<Room> findAvailable(DateRange range, int guests)` — `class Candidate implements Comparable<Candidate>` for sorting by price; it captures the effectively final parameter `range`.
* An **anonymous** class `Comparator<Room>` by room number — then replace it with a lambda and `Comparator.comparing`. ❓ What can an anonymous class do that a lambda cannot (its own fields, `this`)?

### Generics

* `interface Identifiable<ID extends Comparable<ID>> { ID id(); }`.
* `class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>>` — `save(T)`, `Optional<T> findById(ID)`, `List<T> findAll(Predicate<? super T> filter)`, `List<T> sorted()` (by `id`). Use it for guests (`Long`) and rooms (`String`).
* `record Interval<T extends Comparable<? super T>>(T from, T to)` with `contains(T)` and `overlaps(Interval<T>)`. ❓ Change the bound to `T extends Comparable<T>` and try to create an `Interval<LocalDate>` — explain the error.
* A generic method `static <T extends Comparable<? super T>> T max(Collection<? extends T> items)`.
* PECS: `static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src)`. Show that a `List<Suite>` can be moved into a `List<Room>` and into a `List<Object>`, but not the other way round.
* A recursive bound: `abstract class Entity<SELF extends Entity<SELF>>` with a method `SELF withNote(String note)`, so that `guestEntity.withNote("x").withNote("y")` returns the concrete type without casts.
* ❓ Type erasure and raw types: explain why `new T[10]`, `x instanceof List<String>` and overloading `void f(List<String>)` + `void f(List<Integer>)` do not compile. Create a raw `List raw = new ArrayList<String>(); raw.add(42);` — where and with which exception does it "blow up"?

### Access Modifiers at the Module Level (bonus, no points)

Add a `module-info.java` that exports only `pl.mini.hotel.booking` and `pl.mini.hotel.model`. Make sure another module cannot see the `public` classes of `pl.mini.hotel.rooms`.

Commit, tag it `lab16` and push.
