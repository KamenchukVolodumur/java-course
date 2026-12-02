---
title: Lab 15: Language Basics — the TextKit Library of Text and Number Utilities
description: Primitive types, conversions and overflow, BigDecimal and BigInteger, char and Unicode, autoboxing; String methods, the String Pool, StringBuilder, escaping, text blocks and formatting; arrays, the Arrays class, covariance and varargs; toString/equals/hashCode/clone; switch in all its forms, labels, var, final, parameter passing, overloading, packages and static imports.
---

## Before You Start

> [!NOTE]
> **Lectures:** 03.1 "The Type System", 03.2 "Primitive Types", 03.3 "Strings", 03.4 "Arrays", 03.5 "The Object Class", 03.6 "Statements", 03.7 "Variables", 03.8 "Method Parameters", 03.9 "Packages and import" · **Time:** 3 h · **Points:** 10

You will write a small utility library, **TextKit**: every method is a small task on one topic of the "Language Basics" chapter. Besides the library methods, you write your own `PitfallsTest`: every language "pitfall" in it is pinned down as an `assertEquals`/`assertThrows` with the correct expected value.

```text
src/main/java/pl/mini/textkit/
├── TextKitDemo.java          ← main: calls everything and prints the results
├── numbers/   Numbers.java, package-info.java
├── text/      Strings.java, package-info.java
├── arrays/    ArrayTools.java, Point.java, Polygon.java, package-info.java
└── lang/      Describer.java, Params.java, package-info.java
src/test/java/pl/mini/textkit/
├── TextKitTest.java          ← given
└── PitfallsTest.java         ← yours
```

### Rules

* Utility classes are `final`, with a private constructor and only `static` methods.
* No Stream API (except `String.codePoints()`/`chars()` in stage 1) and no third-party libraries.
* Check every method in `TextKitDemo` against the examples from the "Check" tables.
* `PitfallsTest`: write the expected value first, **then** run the test. If it fails, figure out why and fix the expectation.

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

## Stage 1: Numbers, Conversions and Unicode (2 pts)

### Numbers

The `pl.mini.textkit.numbers.Numbers` class. Use `import static java.lang.Math.*;`.

**Integers and overflow**

| Method | Requirements |
| --- | --- |
| `int saturatedAdd(int a, int b)` | on overflow it "sticks" to `Integer.MAX_VALUE`/`MIN_VALUE`; without `addExact` — compute in `long` |
| `byte toByteExact(int v)` | does not fit in a `byte` → `ArithmeticException("out of byte range: 200")` |
| `int unsignedByte(byte b)` | the byte's value as unsigned (0..255) |
| `long factorialExact(int n)` | with `multiplyExact`; overflow → `ArithmeticException` |
| `BigInteger factorial(int n)` | with no size limit |

**Fractions and money**

| Method | Requirements |
| --- | --- |
| `double average(int... values)` | sum in a `long`; an empty list → `Double.NaN` |
| `BigDecimal[] splitBill(BigDecimal total, int people)` | shares to the cent; the shares add up **exactly** to `total`; the "extra" cents go to the first people |

**Parsing and comparing**

| Method | Requirements |
| --- | --- |
| `int parseOrDefault(String s, int def)` | `Integer.parseInt(s.strip())`; `null` or an invalid string → `def` |
| `int parseBinary(String bits)` / `String toBinary(int v)` | `Integer.parseInt(s, 2)` / `Integer.toBinaryString` |
| `boolean sameValue(Integer a, Integer b)` | a null-safe value comparison (both `null` → `true`) |
| `int countLetters(String s)` | the number of letter **code points** (`codePoints()` + `Character.isLetter`) |

### Check

| Call | Result |
| --- | --- |
| `saturatedAdd(Integer.MAX_VALUE, 1)` | `2147483647` |
| `saturatedAdd(-2_000_000_000, -2_000_000_000)` | `-2147483648` |
| `unsignedByte((byte) -1)` | `255` |
| `average(1, 2)` / `average()` | `1.5` / `NaN` |
| `factorialExact(20)` / `factorialExact(21)` | `2432902008176640000` / `ArithmeticException` |
| `factorial(25)` | `15511210043330985984000000` |
| `splitBill(new BigDecimal("100.00"), 3)` | `[33.34, 33.33, 33.33]` |
| `parseOrDefault(" 42 ", 0)` / `("4x", -1)` / `(null, 7)` | `42` / `-1` / `7` |
| `parseBinary("1011")` / `toBinary(11)` | `11` / `"1011"` |
| `sameValue(128, 128)` | `true` (while `==` would give `false`) |
| `countLetters("Їжак 🦔!")` | `4` |

### PitfallsTest: Numbers

Create `PitfallsTest` with a `@Test void numbers()` method. For each expression — `assertEquals(<expected>, <expression>)`:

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

## Stage 2: Strings (3 pts)

### Strings

The `pl.mini.textkit.text.Strings` class.

| Method | Requirements |
| --- | --- |
| `boolean isPalindrome(String s)` | ignores case and everything except letters and digits; `StringBuilder.reverse` |
| `String capitalizeWords(String s)` | removes extra spaces; every word starts with a capital, the rest lower-case |
| `String compress(String s)` | RLE: `"aaabccdddd"` → `"a3bc2d4"`; digits in the input → `IllegalArgumentException` |
| `String decompress(String s)` | the inverse of `compress`; a count may have several digits |
| `String caesar(String s, int shift)` | shifts Latin letters keeping case; the rest unchanged; any `shift` via `Math.floorMod` |
| `int countOccurrences(String text, String word)` | overlapping, via `indexOf(word, from)` |
| `String escapeJson(String s)` | `"` → `\"`, `\` → `\\`, a line break → `\n`, a tab → `\t` |
| `String table(String[] headers, String[][] rows)` | a column's width is its longest value; no trailing spaces (`stripTrailing`) |
| `String receipt(String customer, String[] names, double[] prices)` | a **text block** + `String.format(Locale.ROOT, ...)` |

### Check

| Call | Result |
| --- | --- |
| `isPalindrome("А роза упала на лапу Азора")` | `true` |
| `capitalizeWords("  hello   wORLD of java ")` | `"Hello World Of Java"` |
| `decompress("x12")` | twelve `x` |
| `caesar("Hello, World!", 3)` | `"Khoor, Zruog!"` |
| `caesar("Hello, World!", 29)` | `"Khoor, Zruog!"` |
| `caesar(caesar(s, 3), -3)` | `s` |
| `countOccurrences("aaaa", "aa")` | `3` |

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

### A Measurement in TextKitDemo

Concatenate 100,000 `"x"` strings in two ways — `s += "x"` and a `StringBuilder` — and print:

```text
concat +=: 1234 ms, StringBuilder: 2 ms
```

## Stage 3: Arrays and the Object Class (2 pts)

### ArrayTools

| Method | Requirements |
| --- | --- |
| `int[][] pascal(int n)` | a jagged array: row `i` has length `i + 1` |
| `int[][] rotateRight(int[][] m)` | a 90° clockwise rotation; a jagged or empty array → `IllegalArgumentException` |
| `int[] topK(int[] a, int k)` | the k largest in descending order; does **not** modify the input (`copyOf`, `sort`, `copyOfRange`) |
| `boolean containsSorted(int[] sorted, int key)` | `Arrays.binarySearch` |
| `int insertionPoint(int[] sorted, int key)` | the index where `key` must be inserted to keep the array sorted; from the `binarySearch` result |
| `int max(int first, int... rest)` | at least one argument is guaranteed at compile time |
| `void fillAll(Object[] target, Object value)` | `Arrays.fill` |

### Check

| Call | Result |
| --- | --- |
| `Arrays.deepToString(pascal(5))` | `[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]` |
| `rotateRight({{1,2,3},{4,5,6}})` | `[[4, 1], [5, 2], [6, 3]]` |
| `topK({5,1,9,3,7}, 3)` | `[9, 7, 5]` |
| `insertionPoint({1, 3, 5, 7}, 4)` / `(…, 5)` / `(…, 9)` | `2` / `2` / `4` |
| `fillAll(new String[2], 42)` | `ArrayStoreException` |

### Point

`final class Point` with `final int x, y` fields — **not** a record, everything is written by hand:

* `toString()` → `(1, 2)`;
* `equals` via `getClass()`;
* `hashCode` via `Objects.hash`, consistent with `equals`.

### Polygon

`class Polygon implements Cloneable`:

* stores `Point[] vertices`, has `void move(int index, Point p)`;
* `clone()` returns `Polygon` (a covariant type) and throws no checked exception;
* `clone()` copies the **array**: after `copy.move(0, ...)` the original is unchanged. `Point` is immutable, so the points themselves need no copying.

### PitfallsTest: Arrays

**`@Test void arrays()`**:

| What to check | How |
| --- | --- |
| `int[].class.getName()`, `String[].class.getName()` | `assertEquals` |
| `Arrays.equals(a, b)` and `a.equals(b)` for two equal `int[]` | `assertTrue` / `assertFalse` |
| `Arrays.asList(arr).add(1)` | `assertThrows(UnsupportedOperationException.class, ...)` |
| `Arrays.binarySearch(new int[]{1, 3, 5, 7}, 4)` | `assertEquals` |
| `copy.move(0, ...)` after `clone()` | the original's vertex is unchanged |

## Stage 4: Statements, Variables, Parameters and Packages (3 pts)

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

### Describer: daysIn — Arrows and yield

`int daysIn(String month, int year)`:

* a switch expression with arrows and several labels: `case "APR", "JUN", "SEP", "NOV" -> 30;`;
* for February — a block with `yield` and a leap-year check;
* case-insensitive; an unknown month → `IllegalArgumentException`.

### Describer: perks — the Classic switch

`String perks(int level)` — a **classic** switch with deliberate fall-through:

| level | Result |
| --- | --- |
| 3 | `"gold silver bronze"` |
| 2 | `"silver bronze"` |
| 1 | `"bronze"` |
| anything else | an exception |

### Describer: Labels

* `record Cell(int row, int col)` and `Cell find(int[][] m, int target)` — a search with `break outer;`; not found → `null`.
* `int rowsWithoutNegatives(int[][] m)` — with `continue outer;`.

### Params

| Method | What it does |
| --- | --- |
| `MinMax minMax(int first, int... rest)` | returns several values through `record MinMax(int min, int max)` |
| `void swap(int a, int b)` | swaps the parameters |
| `void swap(int[] arr, int i, int j)` | swaps array elements |
| `void reset(StringBuilder sb)` | `sb = new StringBuilder()` |
| `void clear(StringBuilder sb)` | `sb.setLength(0)` |
| `greet(String name)` | a default value through overloading: `greet(name, "Hello")` |

### PitfallsTest: Parameters and Overloading

**`@Test void passByValue()`** — after each call check the caller's data:

| Call | What to check |
| --- | --- |
| `swap(x, y)` | `x` and `y` are unchanged |
| `swap(arr, 0, 1)` | the elements are swapped |
| `reset(sb)` | the contents of `sb` are unchanged |
| `clear(sb)` | `sb` is empty |

**`@Test void overloading()`** — declare a nested class in the test with the methods `f(int)`, `f(long)`, `f(Integer)`, `f(Object)`, `f(int...)`. Each returns its own name: `"int"`, `"long"`, … Check with `assertEquals` which method is chosen for:

```java
f(5)   f(5L)   f('a')   f((short) 1)   f(Integer.valueOf(5))   f("s")   f()
```

`f(null)` does not compile — leave it commented out.

**`@Test void defaults()`** — a class with uninitialized `int`, `boolean`, `char`, `double`, `String` fields; check their default values.

### Variables

* In `TextKitDemo` rewrite at least 5 declarations with `var`.
* Add a lambda that captures a loop counter. As is, it does not compile — fix it with an effectively final copy.

### Packages

* Every package has a `package-info.java` with a Javadoc description.
* `Strings.isAsciiLetter(char)` is **package-private**: it is not accessible from `TextKitDemo`.
* Use both `java.util.List` and `java.awt.List` in `TextKitDemo` — resolve the name clash with a fully qualified name.
* `TextKitDemo.VERSION` is a `public static final String`; use it from another package through a static import.

Commit, tag it `lab15` and push.
