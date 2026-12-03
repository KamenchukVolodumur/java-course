---
title: Lab 15: Language Basics — the TextKit Library of Text and Number Utilities
description: Primitive types, conversions and overflow, BigDecimal and BigInteger, char and Unicode, autoboxing; String methods, the String Pool, StringBuilder, escaping, text blocks and formatting; arrays, the Arrays class, covariance and varargs; toString/equals/hashCode/clone; switch in all its forms, labels, var, final, parameter passing, overloading, packages and static imports.
---

## Before You Start

You will write a small utility library, **TextKit**: every method is a small task on one topic of the "Language Basics" chapter. Besides the library methods, you fill in the `PitfallsTest` from the starter: every language "pitfall" in it must be pinned down as an `assertEquals`/`assertThrows` with the correct expected value.

```text
src/main/java/pl/mini/textkit/
├── TextKitDemo.java          ← main: calls everything and prints the results
├── TextKitChecks.java        ← given: checks for the stages (uncomment one by one)
├── numbers/   Numbers.java, package-info.java
├── text/      Strings.java, package-info.java
├── arrays/    ArrayTools.java, Point.java, Polygon.java, package-info.java
└── lang/      Describer.java, Params.java, package-info.java
src/test/java/pl/mini/textkit/
├── TextKitTest.java          ← given
└── PitfallsTest.java         ← skeleton, your expectations
```

### Rules

* Utility classes are `final`, with a private constructor and only `static` methods.
* No Stream API (except `String.codePoints()`/`chars()` in stage 1) and no third-party libraries.
* Check every method in `TextKitChecks`: after a stage, uncomment its `STAGE N` block and run `main`.
* `PitfallsTest`: the setup code is already written and the checks are commented out. Uncomment a line, replace `???` with the expected value (and `assert???` with the right assert) and only **then** run the test. If it fails, figure out why and fix the expectation.

## A Quick Theory Recap

```java
byte b = (byte) 200;                  // -56: a narrowing conversion drops the high bits
int big = Math.addExact(a, b);        // ArithmeticException instead of a silent overflow
BigDecimal x = new BigDecimal("0.1"); // from a string! new BigDecimal(0.1) inherits the double error
Integer i1 = 127, i2 = 127;           // i1 == i2 → true (the -128..127 cache), for 128 → false
"🦔".length();                        // 2: an emoji takes two chars (a surrogate pair)
```

```java
var sb = new StringBuilder();
for (String w : words) sb.append(w).append(", ");
sb.setLength(Math.max(0, sb.length() - 2));      // drop the last comma

String json = """
    {"name": "%s",\
     "age": %d}
    """.formatted(name, age);                    // \ — no line break
```

```java
String r = switch (o) {                          // pattern matching (Java 21)
    case null -> "null";
    case Integer n when n < 0 -> "negative";
    case Integer n -> "int";
    case String s -> "string " + s.length();
    default -> "other";
};
```

## Stage 1: Numbers, Conversions and Unicode

### Numbers

The `pl.mini.textkit.numbers.Numbers` class. Use `import static java.lang.Math.*;`.

**Integers and overflow**

| Method | What it does | How / constraints |
| --- | --- | --- |
| `int saturatedAdd(int a, int b)` | returns `a + b`; if the sum does not fit in an `int`, returns `Integer.MAX_VALUE` (or `MIN_VALUE` for negatives). `saturatedAdd(MAX_VALUE, 1)` → `2147483647` | without `addExact` — compute in `long` |
| `byte toByteExact(int v)` | returns `v` as a `byte` if it is within -128..127; otherwise throws `ArithmeticException("out of byte range: 200")` (the message holds `v` itself) | |
| `int unsignedByte(byte b)` | returns the byte's value as an unsigned number 0..255: `(byte) -1` → `255` | |
| `long factorialExact(int n)` | returns `n!`; if the result does not fit in a `long` (`n > 20`), throws `ArithmeticException` | with `multiplyExact` |
| `BigInteger factorial(int n)` | returns `n!` of any size: `factorial(25)` → `15511210043330985984000000` | |

**Fractions and money**

| Method | What it does | How / constraints |
| --- | --- | --- |
| `double average(int... values)` | returns the arithmetic mean of the arguments: `average(1, 2)` → `1.5`; no arguments → `Double.NaN` | sum in a `long` |
| `BigDecimal[] splitBill(BigDecimal total, int people)` | splits the bill `total` into `people` shares to the cent; the shares add up **exactly** to `total`, the "extra" cents go to the first people: `splitBill(100.00, 3)` → `[33.34, 33.33, 33.33]` | |

**Parsing and comparing**

| Method | What it does | How / constraints |
| --- | --- | --- |
| `int parseOrDefault(String s, int def)` | returns the number in `s` (spaces at the edges are ignored): `" 42 "` → `42`; for `null` or an invalid string (`"4x"`) returns `def` | `Integer.parseInt(s.strip())` |
| `int parseBinary(String bits)` | returns the number written in binary: `"1011"` → `11` | `Integer.parseInt(s, 2)` |
| `String toBinary(int v)` | returns the binary form of the number: `11` → `"1011"` | `Integer.toBinaryString` |
| `boolean sameValue(Integer a, Integer b)` | `true` if both hold the same value or both are `null`: `sameValue(128, 128)` → `true` | no `==` for `Integer`; null-safe |
| `int countLetters(String s)` | returns the number of letters in the string (emoji, spaces and punctuation are not letters): `"Їжак 🦔!"` → `4` | count **code points**: `codePoints()` + `Character.isLetter` |

**Reading:** [Primitive Types → Overflow](#03-primitive-types/sec-1-h2) · [Primitive Types → Numeric Conversions](#03-primitive-types/sec-1) · [Primitive Types → The char Type and Unicode](#03-primitive-types/sec-4) · [Primitive Types → Converting Between Strings and Numbers](#03-primitive-types/sec-5)

### Check

Uncomment the `STAGE 1` block in `TextKitChecks` and run `main`: every line prints `OK`, `FAIL` (with the expected and the actual value) or `TODO`.

### PitfallsTest: Numbers

In `PitfallsTest`, fill in the `@Test void numbers()` method. For each expression — `assertEquals(<expected>, <expression>)`:

```java
(byte) 200            (int) 3.99e10         (int) -0.9            (char) 65            (int) 'я'
Math.round(-2.5)      Math.round(2.5)       -7 / 2                Math.floorDiv(-7, 2)
-7 % 3                Math.floorMod(-7, 3)  0.1 + 0.2 == 0.3      1.0 / 0              0.0 / 0
Double.NaN == Double.NaN                    Double.compare(0.0, -0.0)
new BigDecimal("2.50").equals(new BigDecimal("2.5"))
```

Add two more:

* `assertThrows(NullPointerException.class, ...)` — auto-unboxing `Integer n = null; int m = n;`.
* `assertNotEquals(new BigDecimal("0.1"), new BigDecimal(0.1))`.

**Reading:** [Primitive Types → Numeric Promotion in Expressions](#03-primitive-types/sec-1-h3) · [Primitive Types → Special Floating-Point Values](#03-primitive-types/sec-1-h4) · [Primitive Types → Autoboxing](#03-primitive-types/sec-6)

## Stage 2: Strings

### Strings

The `pl.mini.textkit.text.Strings` class.

| Method | What it does | How / constraints |
| --- | --- | --- |
| `boolean isPalindrome(String s)` | `true` if the string reads the same both ways, ignoring case and everything except letters and digits: `"А роза упала на лапу Азора"` → `true` | `StringBuilder.reverse` |
| `String capitalizeWords(String s)` | returns the words separated by single spaces, each starting with a capital, the other letters lower-case; spaces at the edges removed: `"  hello   wORLD of java "` → `"Hello World Of Java"` | |
| `String compress(String s)` | compresses runs of equal characters (RLE): the character followed by the run length if it is greater than 1: `"aaabccdddd"` → `"a3bc2d4"`; a string with digits → `IllegalArgumentException` | `StringBuilder` |
| `String decompress(String s)` | expands the result of `compress` back: `"a3bc2d4"` → `"aaabccdddd"`, `"x12"` → 12 letters `x` | a count may have several digits |
| `String caesar(String s, int shift)` | the Caesar cipher: shifts each Latin letter by `shift` positions around the alphabet, keeping case; other characters unchanged: `("Hello, World!", 3)` → `"Khoor, Zruog!"`; `shift` may be negative or greater than 26 | `Math.floorMod` |
| `int countOccurrences(String text, String word)` | returns how many times `word` occurs in `text`, overlaps included: `("aaaa", "aa")` → `3` | a loop with `indexOf(word, from)` |
| `String escapeJson(String s)` | returns a string usable as a JSON literal: `"` → `\"`, `\` → `\\`, a line break → `\n`, a tab → `\t`; other characters unchanged | |
| `String table(String[] headers, String[][] rows)` | builds a text table: the header row, a line of `-` (with `+` where columns meet), then the data rows; columns are separated by `" \| "`, each value is padded with spaces on the right to the column width. See the example below, under "Check" | a column's width is its longest value (header included); no trailing spaces (`stripTrailing`) |
| `String receipt(String customer, String[] names, double[] prices)` | builds a receipt: the header `=== RECEIPT ===`, a `Customer: …` line, one line per item and a `Total:` line with the sum of prices. See the example below, under "Check" | a **text block** + `String.format(Locale.ROOT, ...)`; items and the total in the format `%-10s%7.2f` |

**Reading:** [Strings → Main Methods](#03-strings/sec-4) · [Strings → Mutable Strings: StringBuilder](#03-strings/sec-3) · [Strings → String Formatting](#03-strings/sec-7)

### Check

Uncomment the `STAGE 2` block in `TextKitChecks` and run `main`: every line prints `OK`, `FAIL` (with the expected and the actual value) or `TODO`.

`table(new String[]{"Name", "Qty"}, new String[][]{{"Milk", "2"}, {"Bread", "10"}})`:

```text
Name  | Qty
------+----
Milk  | 2
Bread | 10
```

`receipt("Ann", new String[]{"Milk", "Bread"}, new double[]{3.5, 12})` — the items and the total in the `%-10s%7.2f` format:

```text
=== RECEIPT ===
Customer: Ann
Milk         3.50
Bread       12.00
Total:      15.50
```

### PitfallsTest: Strings

**`@Test void stringPool()`** — `assertSame` or `assertNotSame` for each pair:

```java
String a = "java";
String b = "ja" + "va";
String part = "ja";
String c = part + "va";
String d = new String("java");
final String fpart = "ja";
String e = fpart + "va";
// pairs: (a, b), (a, c), (a, d), (a, c.intern()), (a, e)
```

**`@Test void stringMethods()`** — `assertEquals` for each expression:

```java
"1.2.3".split(".").length          "a,b,,".split(",").length         "a,b,,".split(",", -1).length
"a.b".replace(".", "!")            "a.b".replaceAll(".", "!")
" x ".trim().length()              " x ".strip().length()
"apple".compareTo("banana") < 0    "Ab".equalsIgnoreCase("aB")       " ".isEmpty()       " ".isBlank()
```

**Reading:** [Strings → Comparing Strings and the String Pool](#03-strings/sec-1) · [Strings → Escaping Characters](#03-strings/sec-5)

### A Measurement in TextKitDemo

Concatenate 100,000 `"x"` strings in two ways — `s += "x"` and a `StringBuilder` — and print:

```text
concat +=: 1234 ms, StringBuilder: 2 ms
```

**Reading:** [Strings → Mutable Strings: StringBuilder](#03-strings/sec-3)

## Stage 3: Arrays and the Object Class

### ArrayTools

| Method | What it does | How / constraints |
| --- | --- | --- |
| `int[][] pascal(int n)` | returns the first `n` rows of Pascal's triangle: `pascal(5)` → `[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]` | a jagged array: row `i` has length `i + 1` |
| `int[][] rotateRight(int[][] m)` | returns a **new** matrix — `m` rotated 90° clockwise: `{{1,2,3},{4,5,6}}` → `{{4,1},{5,2},{6,3}}`; a jagged or empty array → `IllegalArgumentException` | |
| `int[] topK(int[] a, int k)` | returns the `k` largest elements in descending order: `({5,1,9,3,7}, 3)` → `[9, 7, 5]` | does **not** modify the input (`copyOf`, `sort`, `copyOfRange`) |
| `boolean containsSorted(int[] sorted, int key)` | `true` if `key` is in the sorted array | `Arrays.binarySearch` |
| `int insertionPoint(int[] sorted, int key)` | returns the index where `key` must be inserted to keep the array sorted; if `key` is already there — its index: `({1,3,5,7}, 4)` → `2`, `(…, 5)` → `2`, `(…, 9)` → `4` | from the `binarySearch` result (a negative one is `-(insertion point) - 1`) |
| `int max(int first, int... rest)` | returns the largest argument: `max(4, 9, 2)` → `9` | the signature guarantees at least one argument at compile time |
| `void fillAll(Object[] target, Object value)` | writes `value` into every cell of `target`; `fillAll(new String[2], 42)` must throw `ArrayStoreException` | `Arrays.fill` |

**Reading:** [Arrays → The Arrays Class](#03-arrays/sec-1) · [Arrays → Multidimensional Arrays](#03-arrays/sec-3) · [Arrays → Variable Number of Arguments (varargs)](#03-arrays/sec-4)

### Check

Uncomment the `STAGE 3` block in `TextKitChecks` and run `main`: every line prints `OK`, `FAIL` (with the expected and the actual value) or `TODO`.

### Point

`final class Point` with `final int x, y` fields — **not** a record, everything is written by hand:

* `toString()` → `(1, 2)`;
* `equals` via `getClass()`;
* `hashCode` via `Objects.hash`, consistent with `equals`.

**Reading:** [The Object Class → equals and hashCode](#03-object/sec-4) · [The Object Class → toString](#03-object/sec-3)

### Polygon

`class Polygon implements Cloneable`:

* stores `Point[] vertices`, has `void move(int index, Point p)`;
* `clone()` returns `Polygon` (a covariant type) and throws no checked exception;
* `clone()` copies the **array**: after `copy.move(0, ...)` the original is unchanged. `Point` is immutable, so the points themselves need no copying.

**Reading:** [The Object Class → clone](#03-object/sec-6) · [Arrays of Primitives and Arrays of References](#03-arrays/sec-0-h0)

### PitfallsTest: Arrays

**`@Test void arrays()`**:

| What to check | How |
| --- | --- |
| `int[].class.getName()`, `String[].class.getName()` | `assertEquals` |
| `Arrays.equals(a, b)` and `a.equals(b)` for two equal `int[]` | `assertTrue` / `assertFalse` |
| `Arrays.asList(arr).add(1)` | `assertThrows(UnsupportedOperationException.class, ...)` |
| `Arrays.binarySearch(new int[]{1, 3, 5, 7}, 4)` | `assertEquals` |
| `copy.move(0, ...)` after `clone()` | the original's vertex is unchanged |

**Reading:** [Arrays → Array Covariance](#03-arrays/sec-2) · [Arrays → The Arrays Class](#03-arrays/sec-1)

## Stage 4: Statements, Variables, Parameters and Packages

### Describer: describe — switch with Patterns

`String describe(Object o)` — a **switch expression with patterns**:

| Input | Result |
| --- | --- |
| `null` | `"null"` |
| a negative `Integer` (a `when` guard) | `"negative int -5"` |
| any other `Integer` | `"int 7"` |
| an empty or blank `String` | `"blank string"` |
| any other `String` | `"string of length 5"` |
| `int[]` | `"int array of 3"` |
| `Point p` | `"point (1, 2)"` |
| anything else | `"other: " + the class name` |

**Reading:** [Statements → Pattern Matching in switch (Java 21)](#03-statements/sec-4)

### Describer: daysIn — Arrows and yield

`int daysIn(String month, int year)` returns the number of days in the month `month` (`"JAN"`, `"FEB"`, …, `"DEC"`) of year `year`: `daysIn("feb", 2024)` → `29`, `daysIn("APR", 2025)` → `30`.

* a switch expression with arrows and several labels: `case "APR", "JUN", "SEP", "NOV" -> 30;`;
* for February — a block with `yield` and a leap-year check;
* case-insensitive; an unknown month → `IllegalArgumentException`.

**Reading:** [Statements → The switch Expression](#03-statements/sec-3) · [Statements → Arrow Branches](#03-statements/sec-2-h1)

### Describer: perks — the Classic switch

`String perks(int level)` returns the perks of a level: each level gets its own perk plus all perks of the lower levels. Implement it with a **classic** switch with deliberate fall-through:

| level | Result |
| --- | --- |
| 3 | `"gold silver bronze"` |
| 2 | `"silver bronze"` |
| 1 | `"bronze"` |
| anything else | an exception |

**Reading:** [Statements → The Classic switch: Fall-Through](#03-statements/sec-2-h0)

### Describer: Labels

* `record Cell(int row, int col)` and `Cell find(int[][] m, int target)` — returns the position of the first occurrence of `target` (row by row, left to right); not found → `null`. Leave both loops with `break outer;`.
* `int rowsWithoutNegatives(int[][] m)` — returns the number of rows that contain no negative number: `{{1, 2}, {3, -1}, {0}}` → `2`. As soon as a row has a negative — `continue outer;`.

**Reading:** [Statements → Labels, break and continue](#03-statements/sec-1)

### Params

| Method | What it does |
| --- | --- |
| `MinMax minMax(int first, int... rest)` | returns the smallest and the largest argument as one `record MinMax(int min, int max)`: `minMax(4, 9, 2)` → `MinMax[min=2, max=9]` |
| `void swap(int a, int b)` | swaps the values of parameters `a` and `b` (inside the method) |
| `void swap(int[] arr, int i, int j)` | swaps the elements `arr[i]` and `arr[j]` |
| `void reset(StringBuilder sb)` | assigns a new empty object to the parameter: `sb = new StringBuilder()` |
| `void clear(StringBuilder sb)` | clears the contents of the object passed in: `sb.setLength(0)` |
| `String greet(String name, String greeting)` | returns a greeting: `greet("Ann", "Hi")` → `"Hi, Ann!"` |
| `String greet(String name)` | the same with the default greeting — simply calls `greet(name, "Hello")`: `greet("Ann")` → `"Hello, Ann!"` |

**Reading:** [Method Parameters → By Value Only](#03-parameters/sec-0) · [Method Parameters → How to Return Several Values](#03-parameters/sec-1) · [Method Parameters → Variable-Length Arguments (varargs)](#03-parameters/sec-3)

### PitfallsTest: Parameters and Overloading

**`@Test void passByValue()`** — after each call check the caller's data:

| Call | What to check |
| --- | --- |
| `swap(x, y)` | `x` and `y` are unchanged |
| `swap(arr, 0, 1)` | the elements are swapped |
| `reset(sb)` | the contents of `sb` are unchanged |
| `clear(sb)` | `sb` is empty |

**`@Test void overloading()`** — the test already has a nested class `Overloads` with the methods `f(int)`, `f(long)`, `f(Integer)`, `f(Object)`, `f(int...)`. Each returns its own name: `"int"`, `"long"`, … Check with `assertEquals` which method is chosen for:

```java
f(5)   f(5L)   f('a')   f((short) 1)   f(Integer.valueOf(5))   f("s")   f()
```

`f(null)` does not compile — leave it commented out.

**`@Test void defaults()`** — the given class `Defaults` with uninitialized `int`, `boolean`, `char`, `double`, `String` fields; check their default values.

**Reading:** [Method Parameters → Method Overloading](#03-parameters/sec-4) · [Method Parameters → By Value Only](#03-parameters/sec-0)

### Variables

* In `TextKitDemo` rewrite at least 5 declarations with `var`.
* Add a lambda that captures a loop counter. As is, it does not compile — fix it with an effectively final copy.

**Reading:** [Variables → Type Inference: var](#03-variables/sec-2) · [Variables → final and effectively final](#03-variables/sec-3) · [Variables → Scope](#03-variables/sec-5)

### Packages

* Every package has a `package-info.java` with a Javadoc description.
* `Strings.isAsciiLetter(char)` is **package-private**: it is not accessible from `TextKitDemo`.
* Use both `java.util.List` and `java.awt.List` in `TextKitDemo` — resolve the name clash with a fully qualified name.
* `TextKitDemo.VERSION` is a `public static final String`; use it from another package through a static import.

Commit, tag it `lab15` and push.

**Reading:** [Packages and import → The import Statement](#03-packages/sec-1) · [Packages and import → Static Import](#03-packages/sec-2) · [Packages and import → package-info.java](#03-packages/sec-4)
