---
title: Lab 16: Creating Types — a Hotel Booking System
description: Classes, initialization order, Builder and immutable types; value objects as records; a sealed room hierarchy with an abstract class, overriding rules and member hiding; protected across packages; interfaces with default, static and private methods and their conflicts; enums with fields and constant-specific behavior, EnumSet and EnumMap; static, inner, local and anonymous classes; generics with bounds, recursive bounds, wildcards (PECS), type erasure and raw types.
---

## Before You Start

You will model the core of a hotel booking system. There are no complex algorithms here: what matters is **type design** — which members are `private` and which `protected`, where a record fits and where a class, where an interface and where an abstract class, and whether the generics are declared correctly.

```text
src/main/java/pl/mini/hotel/
├── HotelDemo.java
├── model/        Money, Guest, DateRange, Stay
├── rooms/        Room, SingleRoom, DoubleRoom, Suite
│   └── family/   FamilyRoom   (another package — to exercise protected)
├── pricing/      Season, Amenity, Billable, Discountable, PricingRule, Refundable
├── booking/      Hotel (with nested types), Booking
└── util/         Interval, Repository, Identifiable, Entity
src/test/java/pl/mini/hotel/
├── HotelTest.java            ← given
└── DesignTest.java           ← yours
```

### Rules

* All fields are `private` (or `protected` if a comment justifies it).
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

| Member | Requirements |
| --- | --- |
| compact constructor | `cents < 0` or `currency == null` → an exception |
| `static Money of(String amount, String currency)` | via `BigDecimal`, no `double`: `Money.of("12.50", "PLN")` |
| `plus`, `minus` | different currencies → `IllegalArgumentException`; a `minus` result < 0 → an exception |
| `times(double factor)` | `HALF_EVEN` rounding |
| `toString()` | `12.50 PLN` |

📖 **Reading:** [Value Objects → Records](#04-value-semantics/sec-1) · [Records → The Compact Constructor](#05-records/sec-1-h0) · [Primitive Types → BigDecimal and BigInteger](#03-primitive-types/sec-2)

### DateRange — a Record

* `DateRange(LocalDate from, LocalDate to)`, requires `from < to`;
* `long nights()`;
* `boolean overlaps(DateRange other)`.

📖 **Reading:** [Value Objects → Records](#04-value-semantics/sec-1) · [Records → The Compact Constructor](#05-records/sec-1-h0)

### Guest — a Class with a Builder

| Fields | |
| --- | --- |
| required | `firstName`, `lastName`, `email` |
| optional | `phone`, `nationality`, `vip`, `notes` (a list of strings) |

* A private constructor + a static nested `Guest.Builder` with fluent methods.
* `build()` checks the required fields: `IllegalStateException("missing: email")`.
* The class is immutable: `final` fields, `List.copyOf(notes)`, getters and no setters.
* Every guest gets a unique `id` from a **static** counter.

📖 **Reading:** [Classes → Creating Objects with Many Parameters](#04-classes/sec-7) · [Nested Types → Static Nested Classes](#04-nested-types/sec-1)

### Initialization Order

Create a separate `InitOrder` class (not `Guest`) with a static block, a field initializer, an instance block and a constructor. Each appends its label to `static List<String> LOG`: `static block`, `field init`, `instance block`, `constructor`.

📖 **Reading:** [Classes → Initializer Blocks and Initialization Order](#04-classes/sec-4) · [Inheritance → Initialization Order](#04-inheritance/sec-6-h0)

### DesignTest: Values

| Test | What to check |
| --- | --- |
| `moneyIsAValue()` | `Money.of("10.00", "PLN")` and `Money.of("10", "PLN")` — `assertEquals` and `assertNotSame`; the same `hashCode` |
| `moneyAsMapKey()` | a `HashMap<Money, String>`: `put` with one instance, `get` with another, equal one |
| `guestIsImmutable()` | changing the list passed to `notes(...)` does not affect the guest; `g.notes().add(...)` → `UnsupportedOperationException` |
| `initOrder()` | after two `new InitOrder()` calls `LOG` equals `[static block, field init, instance block, constructor, field init, instance block, constructor]` |

📖 **Reading:** [Value Objects → Identity and Value](#04-value-semantics/sec-0) · [Classes → Immutable Classes](#04-classes/sec-8)

## Stage 2: Inheritance and a Sealed Hierarchy

```text
Room (sealed, abstract)
├── SingleRoom (final)
├── DoubleRoom (non-sealed) ── FamilyRoom   (package rooms.family)
└── Suite (final)
```

### 2.1. Room

* Fields `private final String number`, `private final int capacity`.
* A `protected Room(String number, int capacity)` constructor with validation.
* `protected abstract Money baseNightlyPrice()`.
* A **template method** `public final Money priceFor(DateRange range, Season season)` = base price × nights × the season multiplier.

📖 **Reading:** [Inheritance → Abstract Classes](#04-inheritance/sec-3) · [Inheritance → final and sealed](#04-inheritance/sec-5)

### 2.2. protected Across Packages

* `protected String describeExtras()` in `Room` returns `""`; subclasses override it.
* `FamilyRoom` lives in the `rooms.family` package — allowed because `DoubleRoom` is `non-sealed`.
* In `FamilyRoom.describeExtras()` call `super.describeExtras()` and append `"cots: 2"`.

📖 **Reading:** [Access Modifiers → The Peculiarities of protected](#04-access-modifiers/sec-1)

### 2.3. A Covariant Return Type

`Room copyWithNumber(String number)` in `Room`; `Suite` overrides it with the return type `Suite`. Check: `Suite s2 = suite.copyWithNumber("502");` compiles without a cast.

📖 **Reading:** [Inheritance → Overriding Rules](#04-inheritance/sec-2-h0)

### 2.4. Hiding

* `public static String kind()` — in `Room` (`"room"`) and in `Suite` (`"suite"`).
* A `protected String label` field — in both classes.
* `toString()` — overridden in `Suite`.

📖 **Reading:** [Inheritance → Hiding Members](#04-inheritance/sec-4)

### 2.5. The Constructor Trap

1. Let the `Room` constructor store `describeExtras()` in an `extrasAtCreation` field, while `FamilyRoom.describeExtras()` uses its own `cots` field.
2. Write a test showing that `extrasAtCreation` contains `cots: 0`, not `cots: 2`.
3. Fix it: the `Room` constructor calls no overridable methods, and `extrasAtCreation` becomes a method.
4. Update the test to the correct behavior.

📖 **Reading:** [Inheritance → Constructors and Initialization Order](#04-inheritance/sec-6)

### 2.6. summary(Room)

`String summary(Room r)` in `HotelDemo` — in two ways:

* `instanceof` with a pattern: `if (r instanceof Suite s && s.hasButler())`;
* an exhaustive `switch` **without** `default` (thanks to `sealed`).

📖 **Reading:** [Pattern Matching → Exhaustiveness and Sealed Hierarchies](#05-pattern-matching/sec-5) · [Inheritance → The instanceof Operator](#04-inheritance/sec-1-h0)

### DesignTest: Inheritance

| Test | What to check |
| --- | --- |
| `hiding()` | for `Room r = new Suite(...)`: `Room.kind()` and `r.label` are the `Room` versions; `r.toString()` is the `Suite` version |
| `constructorTrap()` | from step 2.5 |
| `summaryIsExhaustive()` | `summary` for each of the four room types |

📖 **Reading:** [Inheritance → Polymorphism](#04-inheritance/sec-1) · [Inheritance → Virtual Methods](#04-inheritance/sec-2)

## Stage 3: Interfaces and Enums

### 3.1. Season

`enum Season { LOW(0.8), MID(1.0), HIGH(1.35); }` — a `multiplier` field, a constructor and `static Season of(LocalDate date)`:

| Period | Season |
| --- | --- |
| June–August, 20.12–10.01 | `HIGH` |
| November, March | `LOW` |
| the rest | `MID` |

📖 **Reading:** [Enumerations (enum) → Fields, Constructors and Methods](#04-enums/sec-2) · [Enumerations (enum) → Enums in switch](#04-enums/sec-4)

### 3.2. Amenity

`enum Amenity { WIFI, PARKING, BREAKFAST, SPA }` with an abstract `Money dailyCost()`. Each constant implements it **in its own body** (WIFI — 0, BREAKFAST — 45 PLN, etc.).

A room has `EnumSet<Amenity> amenities`. Add to `Room`:

| Method | Via |
| --- | --- |
| `EnumSet<Amenity> missingAmenities()` | `EnumSet.complementOf` |
| `static EnumSet<Amenity> paidAmenities()` | `EnumSet.range(PARKING, SPA)` |
| an empty set for a room without amenities | `EnumSet.noneOf` |

📖 **Reading:** [Enumerations (enum) → Constant-Specific Behavior](#04-enums/sec-3) · [Enumerations (enum) → Sets of Flags: EnumSet](#04-enums/sec-5)

### 3.3. Occupancy

`Hotel` counts occupancy in an `EnumMap<Season, Integer>`: `Map<Season, Integer> occupancy()`.

📖 **Reading:** [Enumerations (enum) → EnumMap](#04-enums/sec-6)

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

`Booking implements Billable, Discountable` — two `describe()` methods clash. Resolve it by combining both via `Billable.super.describe()` and `Discountable.super.describe()`.

📖 **Reading:** [Interfaces → Default Methods](#04-interfaces/sec-2) · [Interfaces → Default Method Conflicts](#04-interfaces/sec-2-h0)

### 3.5. PricingRule

```java
@FunctionalInterface
interface PricingRule {
    Money apply(Money price, Booking b);
    default PricingRule andThen(PricingRule next) { ... }
}
```

The rules "−10% for VIPs" and "−15% for 7+ nights" are composed into a chain.

📖 **Reading:** [Interfaces → Marker and Functional Interfaces](#04-interfaces/sec-5) · [Functional Interfaces and Lambdas → Function Composition](#05-functional-interfaces/sec-2)

### 3.6. Refundable

A marker interface `Refundable`. `Booking.cancel()` returns the full amount only for bookings that implement it; 50% for the rest.

📖 **Reading:** [Interfaces → Static and Private Methods](#04-interfaces/sec-3)

### DesignTest: Enums

| Test | What to check |
| --- | --- |
| `enumBasics()` | `Amenity.valueOf("SPA")`, `values().length`, `SPA.name()`, `SPA.ordinal()`; `valueOf("spa")` → `IllegalArgumentException` |
| `enumSets()` | `missingAmenities()` and `paidAmenities()` for a concrete room |
| `describeConflict()` | `booking.describe()` contains both parts |
| `refund()` | the full and the partial cancellation amount |

📖 **Reading:** [Enumerations (enum) → Built-in Methods](#04-enums/sec-1)

## Stage 4: Nested Types and Generics

### 4.1. Hotel — Four Kinds of Nested Classes

| Kind | Class | Requirements |
| --- | --- | --- |
| static nested | `Hotel.Floor(int number, List<Room> rooms)` | a record, needs no `Hotel` instance |
| inner | `Hotel.Reservation` | `toString` uses `Hotel.this.name`; created in `Hotel.book(...)` |
| local | `class Candidate implements Comparable<Candidate>` in `findAvailable(DateRange range, int guests)` | sorts by price; captures the effectively final `range` |
| anonymous | a `Comparator<Room>` by room number | then replace it with `Comparator.comparing` |

In `HotelDemo` create a `Reservation` from outside with `hotel.new Reservation(...)`.

📖 **Reading:** [Nested Types → Static Nested Classes](#04-nested-types/sec-1) · [Nested Types → Inner Classes](#04-nested-types/sec-2) · [Nested Types → Local Classes](#04-nested-types/sec-3) · [Nested Types → Anonymous Classes](#04-nested-types/sec-4)

### 4.2. Repository

```java
interface Identifiable<ID extends Comparable<ID>> { ID id(); }

class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>> {
    void save(T item);
    Optional<T> findById(ID id);
    List<T> findAll(Predicate<? super T> filter);
    List<T> sorted();                       // by id
}
```

Use it for guests (`Long`) and rooms (`String`).

📖 **Reading:** [Generics → Generic Classes](#04-generics/sec-2) · [Generics → Bounded Types](#04-generics/sec-4)

### 4.3. Interval and Generic Methods

| Declaration | Requirements |
| --- | --- |
| `record Interval<T extends Comparable<? super T>>(T from, T to)` | `contains(T)`, `overlaps(Interval<T>)`; must work with `LocalDate` |
| `static <T extends Comparable<? super T>> T max(Collection<? extends T> items)` | an empty collection → `NoSuchElementException` |
| `static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src)` | PECS |

📖 **Reading:** [Generics → Generic Methods](#04-generics/sec-3) · [Generics → The PECS Rule](#04-generics/sec-7-h2)

### 4.4. A Recursive Bound

`abstract class Entity<SELF extends Entity<SELF>>` with a `SELF withNote(String note)` method. The chain `guestEntity.withNote("x").withNote("y")` returns the concrete type without casts.

📖 **Reading:** [Generics → Recursive Bounds](#04-generics/sec-5)

### DesignTest: Generics

| Test | What to check |
| --- | --- |
| `intervalOfDates()` | `Interval<LocalDate>`: `contains`, `overlaps` |
| `transferPecs()` | `List<Suite>` → `List<Room>` and → `List<Object>` |
| `selfType()` | `withNote(...).withNote(...)` returns the concrete subtype |
| `rawTypeHeapPollution()` | `List raw = new ArrayList<String>(); raw.add(42);` — the add succeeds, while `String s = strings.get(0)` throws `ClassCastException` |
| `erasure()` | `new ArrayList<String>().getClass() == new ArrayList<Integer>().getClass()` |

📖 **Reading:** [Generics → Invariance](#04-generics/sec-6) · [Generics → Type Erasure](#04-generics/sec-8)

### 4.5. Modules (Bonus)

Add a `module-info.java` that exports only `pl.mini.hotel.booking` and `pl.mini.hotel.model`. Make sure another module cannot see the `public` classes of `pl.mini.hotel.rooms`.

Commit, tag it `lab16` and push.

📖 **Reading:** [Access Modifiers → Modules — Library-Level Encapsulation](#04-access-modifiers/sec-3) · [Modules and Class Loaders → JPMS Modules](#08-modules-classloaders/sec-6)
