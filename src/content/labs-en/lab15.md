---
title: Lab 15: Language Basics — the TextKit Library of Text and Number Utilities
description: Primitive types, conversions and overflow, BigDecimal and BigInteger, char and Unicode, autoboxing; String methods, the String Pool, StringBuilder, escaping, text blocks and formatting; arrays, the Arrays class, covariance and varargs; toString/equals/hashCode/clone; switch in all its forms, labels, var, final, parameter passing, overloading, packages and static imports.
---

## Before You Start

> [!NOTE]
> **Lectures:** 03.1 "The Type System", 03.2 "Primitive Types", 03.3 "Strings", 03.4 "Arrays", 03.5 "The Object Class", 03.6 "Statements", 03.7 "Variables", 03.8 "Method Parameters", 03.9 "Packages and import" · **Time:** 3 h · **Points:** 10

You will write a small utility library, **TextKit**: every method is a small task on a specific topic of the "Language Basics" chapter. Some stages contain ❓ "predict the result" questions: first write your answer in `NOTES.md`, **then** check it by running the code and explain any differences.

```text
src/main/java/pl/mini/textkit/
├── TextKitDemo.java          ← main: calls everything and prints the results
├── numbers/
│   ├── Numbers.java
│   └── package-info.java
├── text/
│   ├── Strings.java
│   └── package-info.java
├── arrays/
│   ├── ArrayTools.java
│   ├── Point.java
│   ├── Polygon.java
│   └── package-info.java
└── lang/
    ├── Describer.java
    ├── Params.java
    └── package-info.java
NOTES.md
```

### Rules

* Utility classes are `final` with a private constructor and only `static` methods.
* No Stream API (except `String.codePoints()`/`chars()` in stage 1) and no third-party libraries.
* Check every method in `TextKitDemo` against the examples in the "Check" tables. JUnit tests are welcome too (not graded).

## A Quick Theory Recap

```java
byte b = (byte) 200;                  // -56: a narrowing conversion drops the high bits
int big = Math.addExact(a, b);        // ArithmeticException instead of a silent overflow
BigDecimal x = new BigDecimal("0.1"); // from a string! new BigDecimal(0.1) inherits the double's error
Integer i1 = 127, i2 = 127;           // i1 == i2 → true (cache -128..127), for 128 → false
"🦔".length();                        // 2: the emoji takes two chars (a surrogate pair)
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

Class `pl.mini.textkit.numbers.Numbers`. Use `import static java.lang.Math.*;` — and explain in `package-info.java` why a static import fits here, while statically importing everything in large classes does not.

| Method | Requirements |
| --- | --- |
| `int saturatedAdd(int a, int b)` | a sum that "sticks" to `Integer.MAX_VALUE`/`MIN_VALUE` on overflow. Without `addExact`: compute in `long` and compare |
| `byte toByteExact(int v)` | `ArithmeticException("out of byte range: 200")` if the value does not fit in a `byte` |
| `int unsignedByte(byte b)` | the byte's value as unsigned (0..255) |
| `double average(int... values)` | the average; `Double.NaN` for an empty list. Compute the sum in `long` |
| `long factorialExact(int n)` | with `multiplyExact`; `ArithmeticException` on overflow |
| `BigInteger factorial(int n)` | without size limits |
| `BigDecimal[] splitBill(BigDecimal total, int people)` | shares rounded to cents, the sum of the shares is **exactly** `total`, the "extra" cents go to the first participants |
| `int parseOrDefault(String s, int def)` | `Integer.parseInt(s.strip())`; `def` for `null` or an invalid string |
| `int parseBinary(String bits)` and `String toBinary(int v)` | with `Integer.parseInt(s, 2)` and `Integer.toBinaryString` |
| `boolean sameValue(Integer a, Integer b)` | null-safe value comparison (both `null` → `true`) |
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

❓ Predict and check (write the result and the explanation in `NOTES.md`):

```java
(byte) 200;   (int) 3.99e10;   (int) -0.9;   (char) 65;   (int) 'я';
Math.round(-2.5);   Math.round(2.5);   -7 / 2;   Math.floorDiv(-7, 2);   -7 % 3;   Math.floorMod(-7, 3);
0.1 + 0.2 == 0.3;   1.0 / 0;   0.0 / 0;   Double.NaN == Double.NaN;   Double.compare(0.0, -0.0);
new BigDecimal(0.1);   new BigDecimal("2.50").equals(new BigDecimal("2.5"));
Integer n = null; int m = n;    // what happens and why?
```

## Stage 2: Strings (3 pts)

Class `pl.mini.textkit.text.Strings`.

| Method | Requirements |
| --- | --- |
| `boolean isPalindrome(String s)` | ignores case and everything except letters and digits; `StringBuilder.reverse` |
| `String capitalizeWords(String s)` | extra spaces are removed, each word starts with a capital letter, the rest is lowercase |
| `String compress(String s)` / `String decompress(String s)` | RLE: `"aaabccdddd"` ↔ `"a3bc2d4"`; a count may have several digits; digits in the input of `compress` → `IllegalArgumentException` |
| `String caesar(String s, int shift)` | shifts Latin letters preserving case; other characters unchanged; any `shift` (negative, > 26) via `Math.floorMod` |
| `int countOccurrences(String text, String word)` | overlapping, with `indexOf(word, from)` |
| `String escapeJson(String s)` | escapes `"`, `\`, newline and tab as `\"`, `\\`, `\n`, `\t` |
| `String table(String[] headers, String[][] rows)` | a text table; column width is the longest value; no trailing spaces (`stripTrailing`) |
| `String receipt(String customer, String[] names, double[] prices)` | a receipt from a template — a **text block** with `String.format(Locale.ROOT, ...)` |

### Check

| Call | Result |
| --- | --- |
| `isPalindrome("А роза упала на лапу Азора")` | `true` |
| `capitalizeWords("  hello   wORLD of java ")` | `"Hello World Of Java"` |
| `decompress("x12")` | twelve `x` characters |
| `caesar("Hello, World!", 3)` / `(…, 29)` / `(…, -3)` after encryption | `"Khoor, Zruog!"` / the same / the original text |
| `countOccurrences("aaaa", "aa")` | `3` |

`table(new String[]{"Name", "Qty"}, new String[][]{{"Milk", "2"}, {"Bread", "10"}})`:

```text
Name  | Qty
------+----
Milk  | 2
Bread | 10
```

`receipt("Ann", new String[]{"Milk", "Bread"}, new double[]{3.5, 12})` — item and total lines use the `%-10s%7.2f` format:

```text
=== RECEIPT ===
Customer: Ann
Milk         3.50
Bread       12.00
Total:      15.50
```

❓ The String Pool. Predict the results of `==` and explain each:

```java
String a = "java";
String b = "ja" + "va";
String part = "ja";
String c = part + "va";
String d = new String("java");
final String fpart = "ja";
String e = fpart + "va";
// a == b, a == c, a == d, a == c.intern(), a == e, a.equals(d)
```

❓ String method traps. Predict and explain:

```java
"1.2.3".split(".").length;          "a,b,,".split(",").length;          "a,b,,".split(",", -1).length;
"a.b".replace(".", "!");            "a.b".replaceAll(".", "!");
" x ".trim().length();    " x ".strip().length();
"apple".compareTo("banana") < 0;    "Ab".equalsIgnoreCase("aB");   " ".isEmpty();   " ".isBlank();
```

❓ Measure the time to concatenate 100,000 strings `"x"` with `s += "x"` and with a `StringBuilder`. Explain the difference in terms of `String` immutability.

## Stage 3: Arrays and the Object Class (2 pts)

### ArrayTools

| Method | Requirements |
| --- | --- |
| `int[][] pascal(int n)` | a jagged array: row `i` has length `i + 1` |
| `int[][] rotateRight(int[][] m)` | rotation by 90° clockwise; a jagged or empty array → `IllegalArgumentException` |
| `int[] topK(int[] a, int k)` | the k largest in descending order; does **not** modify the input (`copyOf`, `sort`, `copyOfRange`) |
| `boolean containsSorted(int[] sorted, int key)` | `Arrays.binarySearch` |
| `int max(int first, int... rest)` | at least one argument guaranteed at compile time |
| `void fillAll(Object[] target, Object value)` | `Arrays.fill`; demonstrate in `TextKitDemo` the `ArrayStoreException` for `fillAll(new String[2], 42)` and explain why this error cannot happen at run time with a `List<Object>` |

Check: `Arrays.deepToString(pascal(5))` → `[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]`; `rotateRight({{1,2,3},{4,5,6}})` → `[[4, 1], [5, 2], [6, 3]]`; `topK({5,1,9,3,7}, 3)` → `[9, 7, 5]`.

### Point and Polygon

* `final class Point` with fields `final int x, y` (**not** a record — write everything by hand): `toString()` → `(1, 2)`, `equals` via `getClass()`, `hashCode` via `Objects.hash`, consistent with `equals`.
* `class Polygon implements Cloneable` stores `Point[] vertices` and has `void move(int index, Point p)`. `clone()` returns `Polygon` (a covariant return type), does not throw a checked exception and copies the **array** — otherwise the copy and the original would share vertices.

❓ Explain:

* Why may `Point` be left without a deep clone, while the array must be copied?
* What do `int[].class.getName()` and `String[].class.getName()` print? How does `p.getClass()` differ from `Point.class`?
* How does `Arrays.equals(a, b)` differ from `a.equals(b)` for arrays? And what does `Arrays.asList(arr).add(1)` do?
* What does `Arrays.binarySearch(new int[]{1, 3, 5, 7}, 4)` return and how do you get the insertion point from it?

## Stage 4: Statements, Variables, Parameters and Packages (3 pts)

### Describer — All Forms of switch

* `String describe(Object o)` — a **switch expression with patterns**: `null` → `"null"`; a negative `Integer` (a `when` guard) → `"negative int -5"`; any other `Integer` → `"int 7"`; an empty/blank `String` → `"blank string"`; any other `String` → `"string of length 5"`; `int[]` → `"int array of 3"`; `Point p` → `"point (1, 2)"`; everything else → `"other: " + class name`. ❓ Swap the `Integer n` and `Integer n when n < 0` branches — what does the compiler say?
* `int daysIn(String month, int year)` — an arrow switch expression with several labels (`case "APR", "JUN", "SEP", "NOV" -> 30;`), February is a block with `yield` and a leap-year check; case-insensitive; an unknown month → `IllegalArgumentException`.
* `String perks(int level)` — a **classic** switch with intentional fall-through: level 3 gets `"gold silver bronze"`, 2 — `"silver bronze"`, 1 — `"bronze"`, anything else → an exception.
* `record Cell(int row, int col)` and `Cell find(int[][] m, int target)` — a search with a **label** and `break outer;` (returns `null` if not found); `int rowsWithoutNegatives(int[][] m)` — with `continue outer;`.

### Params — Parameter Passing and Overloading

* `record MinMax(int min, int max)` and `MinMax minMax(int first, int... rest)` — returning several values.
* `void swap(int a, int b)`, `void swap(int[] arr, int i, int j)`, `void reset(StringBuilder sb)` (does `sb = new StringBuilder()`), `void clear(StringBuilder sb)` (does `sb.setLength(0)`). ❓ Which of them change the caller's data and why does Java always pass parameters by value?
* Default values through overloading: `greet(String name)` → `greet(name, "Hello")`.
* ❓ Overloading. For the methods `f(int)`, `f(long)`, `f(Integer)`, `f(Object)`, `f(int...)`, predict what the calls `f(5)`, `f(5L)`, `f('a')`, `f((short) 1)`, `f(Integer.valueOf(5))`, `f("s")`, `f()`, `f(null)` pick. One of them does not compile — explain why.

### Variables

❓ In `NOTES.md`:

* Rewrite 5 declarations from `TextKitDemo` with `var` and name at least 4 places where `var` **cannot** be used.
* Give an example of a lambda that does not compile because a captured variable is modified, and fix it (effectively final).
* Why must a local variable be initialized before use while a field need not be? What are the default values of `int`, `boolean`, `char`, `double` and `String` fields?

### Packages

* Every package has a `package-info.java` with a Javadoc description.
* The helper `Strings.isAsciiLetter(char)` is **package-private**; make sure it is not accessible from `TextKitDemo`.
* In `TextKitDemo`, use both `java.util.List` and `java.awt.List` — resolve the name conflict with a fully qualified class name.
* Declare the constant `TextKitDemo.VERSION` as `public static final String` and use it from another package through a static import.

Commit, tag it `lab15` and push.
