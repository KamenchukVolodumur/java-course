---
title: Lab 17: Language Features — an Expression Calculator with Variables
description: An expression tree of sealed records with compact constructors and withers, evaluation and simplification with pattern matching (record patterns, when, exhaustiveness, dominance); custom checked and unchecked exceptions with cause chains, Optional instead of null; functional interfaces, composition and method references; events with listeners and PropertyChangeSupport; AutoCloseable, try-with-resources, suppressed exceptions and Cleaner; locale-aware number and date formatting, Formattable; Javadoc documentation.
---

## Before You Start

> [!NOTE]
> **Lectures:** 05.1 "Functional Interfaces and Lambdas", 05.2 "Events", 05.3 "Resource Management", 05.4 "Javadoc", 05.5 "Formatting", 05.6 "null and Optional", 05.7 "Records", 05.8 "Exceptions", 05.9 "Pattern Matching" · **Time:** 3 h · **Points:** 10

You will write a calculator that parses a string such as `2 * (x + 3) - sqrt(16)`, builds an expression tree, simplifies and evaluates it, notifies listeners about the results, keeps a log and formats numbers for different locales.

```text
src/main/java/pl/mini/calc/
├── CalcDemo.java
├── expr/      Expr (sealed), Num, Var, Neg, Abs, Bin, Call, Op, Printer, Simplifier
├── eval/      Env, Evaluator, Functions, EvalException
├── parse/     Lexer, Parser, ParseException
├── events/    EvaluationEvent, EvaluationListener, Calculator
├── io/        HistoryLog
├── format/    ResultFormatter
└── package-info.java (in every package)
```

### Rules

* JDK **21+**. No third-party libraries.
* No public method returns `null`: a missing value is an `Optional` or an empty collection, an error is an exception.
* Every public type and method has Javadoc (stage 4).

## A Quick Theory Recap

```java
sealed interface Expr permits Num, Var, Neg, Bin, Call { }
record Num(double value) implements Expr {
    Num { if (!Double.isFinite(value)) throw new IllegalArgumentException("not finite: " + value); }
}
record Bin(Op op, Expr left, Expr right) implements Expr {
    Bin withLeft(Expr l) { return new Bin(op, l, right); }        // a wither
}

static double eval(Expr e, Env env) {
    return switch (e) {                                            // exhaustive without default
        case Num(var v) -> v;
        case Var(var name) -> env.lookup(name).orElseThrow(() -> new EvalException("unknown variable: " + name));
        case Neg(var inner) -> -eval(inner, env);
        case Bin(Op op, var l, var r) -> op.apply(eval(l, env), eval(r, env));
        case Call(var fn, var arg) -> Functions.get(fn).applyAsDouble(eval(arg, env));
    };
}
```

```java
try (var log = new HistoryLog(path); var calc = new Calculator()) {   // closed in reverse order
    ...
} catch (ParseException | EvalException ex) { ... }                    // multi-catch
```

## Stage 1: Records and Pattern Matching (3 pts)

### 1.1. The Expression Tree

**Op**

`enum Op { ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3) }`:

* fields — the symbol and the precedence;
* `double apply(double a, double b)`;
* division by zero → `EvalException("division by zero")`.

**Records**

| Record | Requirements |
| --- | --- |
| `Num(double value)` | finite numbers only; an extra constructor `Num(int value)` |
| `Var(String name)` | the name is a non-empty identifier (checked in the compact constructor) |
| `Neg(Expr inner)` | |
| `Bin(Op op, Expr left, Expr right)` | |
| `Call(String function, Expr argument)` | |

All fields are non-null (`Objects.requireNonNull`). A static factory `Expr.parse(String)` delegates to the stage 2 parser.

### 1.2. Printer

`String print(Expr e)` prints an expression with the **minimum** number of parentheses, respecting precedence and associativity:

| Tree | Result |
| --- | --- |
| `Bin(MUL, Bin(ADD, x, 3), 2)` | `(x + 3) * 2` |
| `Bin(SUB, a, Bin(SUB, b, c))` | `a - (b - c)` |
| `Bin(ADD, a, Bin(ADD, b, c))` | `a + b + c` |

### 1.3. Simplifier

`Expr simplify(Expr e)` — recursively, with a `switch` over **nested** record patterns and `when`:

| Rule | Example |
| --- | --- |
| constant folding | `2 + 3` → `5` |
| `x * 1`, `1 * x`, `x + 0`, `0 + x`, `x - 0`, `x / 1`, `x ^ 1` → `x` | `y * 1 + 0` → `y` |
| `x * 0`, `0 * x` → `0` | |
| `x - x` → `0` (for equal `Var`s) | |
| `-(-x)` → `x`, `-(Num v)` → `Num(-v)` | |

To match both operands at once, use a **local record**:

```java
record Pair(Expr l, Expr r) {}
switch (new Pair(l, r)) {
    case Pair(Num(var a), Num(var b)) -> ...
    ...
}
```

### 1.4. A New Abs Node

1. Add `record Abs(Expr inner)` to the `permits` clause of `Expr`.
2. Compile: the compiler itself points at every `switch` that is no longer exhaustive.
3. Complete `eval`, `Printer` (`|x - 3|`) and `Simplifier` (`|Num v|` → `Num(|v|)`, `||x||` → `|x|`).
4. Parser: `abs(...)` is still parsed as a `Call`; `Simplifier` turns `Call("abs", e)` into `Abs(e)`.

## Stage 2: Parsing, Exceptions and Optional (2 pts)

### 2.1. Parser — Recursive Descent

```text
expr    := term (('+'|'-') term)*
term    := unary (('*'|'/') unary)*
unary   := '-' unary | power
power   := primary ('^' unary)?
primary := number | identifier | identifier '(' expr ')' | '(' expr ')'
```

### 2.2. Exceptions

| Class | Kind | Requirements |
| --- | --- | --- |
| `ParseException extends Exception` | **checked** | a `position` field; the message `"expected ')' at position 10"`; parser methods declare `throws ParseException` |
| `EvalException extends RuntimeException` | **unchecked** | constructors `(String)` and `(String, Throwable cause)` |

`Functions.get(name)` throws `EvalException("unknown function: foo")` for an unknown function, wrapping the inner `NoSuchElementException` as the **cause**. In `CalcDemo` print the cause chain via `getCause()`.

### 2.3. Env and Optional

| Method | Requirements |
| --- | --- |
| `Optional<Double> lookup(String name)` | variables live in a `Map<String, Double>` |
| `OptionalDouble lookupDouble(String name)` | |
| `Env with(String name, double value)` | a **new** immutable `Env` |
| `double sumDefined(List<Double> values)` | skips `null` elements; `Objects.requireNonNullElse` |
| `List<String> variables(Expr e)` | the expression's variable names in order of appearance; none — an **empty list**, not an `Optional` |

Forbidden:

* `optional.get()` without a check;
* `Optional` as a field or a parameter;
* `optional.isPresent() ? optional.get() : ...`.

Use `orElse`, `orElseGet`, `orElseThrow`, `map`, `filter`, `ifPresentOrElse`, `or` instead.

### Check

| Input | Result |
| --- | --- |
| `2 * (x + 3) - sqrt(16)` with `x = 4` | `10.0` |
| `2 ^ 3 ^ 2` | `512.0` (right-associative) |
| `-x ^ 2` with `x = 3` | `-9.0` |
| `2 * (3 + 4` | `ParseException`: `expected ')' at position 10` |
| `y + 1` with an empty `Env` | `EvalException`: `unknown variable: y` |
| `1 / (x - x)` with `x = 1` | `EvalException`: `division by zero` |
| `variables(x * y + x)` | `[x, y]` |

## Stage 3: Functional Interfaces and Events (2 pts)

### 3.1. Functions — a Function Registry

A `Map<String, DoubleUnaryOperator>` with `sqrt`, `abs`, `sin`, `cos`, `ln` via **method references** (`Math::sqrt`, ...).

| Method | Requirements |
| --- | --- |
| `register(String name, DoubleUnaryOperator f)` | |
| `compose(String newName, String first, String second)` | a new function `first.andThen(second)`; `compose("sqrtabs", "abs", "sqrt")` → `sqrtabs(-16) = 4` |

Your own interface for a `clamp(x, lo, hi)` function:

```java
@FunctionalInterface
interface DoubleTriOperator { double apply(double a, double b, double c); }
```

### 3.2. Standard Functional Interfaces

Use each at least once in `CalcDemo`:

| Interface | What for |
| --- | --- |
| `Supplier<Env>` | default variables |
| `Predicate<Expr>` | `isConstant` |
| `Function<Expr, String>` | `printer` |
| `BiFunction<Expr, Env, Double>` | `evaluator` |

### 3.3. Events

```java
record EvaluationEvent(String input, double result, Duration elapsed) { }

interface EvaluationListener {
    void onEvaluated(EvaluationEvent e);
    default void onError(String input, Exception ex) { }
}
```

`Calculator` — the publisher:

* `AutoCloseable subscribe(EvaluationListener l)` returns a handle; its `close()` unsubscribes the listener;
* `int listenerCount()`;
* listeners live in a `CopyOnWriteArrayList`;
* an exception from one listener does **not** stop delivery to the others.

### 3.4. The precision Property

The number of decimal places, with `PropertyChangeSupport`: `addPropertyChangeListener`, a `"precision"` event with the old and new value.

### Tests

| Test | What to check |
| --- | --- |
| `unsubscribe()` | after `try (var h = calc.subscribe(l)) { ... }` `listenerCount()` is back to 0 and the next evaluation does not reach `l` |
| `failingListener()` | the first listener throws — the second one still receives the event |
| `precisionEvent()` | the listener receives the old and the new value |

## Stage 4: Resources, Formatting, Javadoc (3 pts)

### 4.1. HistoryLog — AutoCloseable

* `HistoryLog(Path file)` opens a `BufferedWriter` in append mode.
* Line format: `2025-03-01 12:00:05 | 2 + 2 = 4` (`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")`, numbers in `Locale.ROOT`).
* `close()` is idempotent; writing after close → `IllegalStateException`.

**A Cleaner as a safety net.** If a `HistoryLog` becomes unreachable without `close()`, the cleaning action prints `HistoryLog was not closed!` to stderr. The action must not reference the `HistoryLog` itself — move the state into a static nested class.

### 4.2. Suppressed Exceptions

1. Write a test resource where both the `try` body and `close()` throw.
2. A `tryWithResources()` test: the primary exception comes from the body, the `close()` exception is in `getSuppressed()`.
3. A `runManually(...)` method: the same **without** try-with-resources, using `try/catch/finally` and `addSuppressed`. A `manualEquivalent()` test checks that the result is the same.

In `CalcDemo` print the total running time in a `finally` block.

### 4.3. ResultFormatter

| Method / format | Example |
| --- | --- |
| `format(1234567.891, en-US)` | `1,234,567.891` |
| `format(1234567.891, de-DE)` | `1.234.567,891` |
| `format(1234567.891, uk-UA)` | `1 234 567,891` |
| `formatMachine(v)` — `Locale.ROOT`, no grouping | `1234567.891` |
| `DecimalFormat("#,##0.00")` with `'` as the grouping separator | `1'234'567.89` |
| scientific `0.###E0` | `1.235E6` |
| percent — `getPercentInstance` | `12%` |

`format` uses `NumberFormat.getInstance(locale)` with the current `precision`.

A `ukrainianGroupingSeparator()` test: the uk-UA grouping separator is **not** a regular space (code 32). Check `DecimalFormatSymbols.getInstance(Locale.forLanguageTag("uk-UA")).getGroupingSeparator()`.

### 4.4. Formattable

`Num implements Formattable`:

| Call | Result |
| --- | --- |
| `String.format("%s", num)` | `3.5` |
| `String.format("%#s", num)` (the ALTERNATE flag) | `Num[3.5]` |
| `String.format("[%-8s]", num)` | `[3.5     ]` |

### 4.5. Date and Time

* `ofLocalizedDateTime(FormatStyle.MEDIUM)` for uk-UA and en-US;
* a custom pattern `"EEEE, d MMMM yyyy"` with a locale.

### 4.6. Javadoc

* All public types and methods: `@param`, `@return`, `@throws`, `{@code ...}`, `{@link Expr}`, `@see`, an example via `{@snippet : ...}`, the special characters `&lt;` and `&amp;`.
* Overridden methods in `Printer` and `Simplifier` — `{@inheritDoc}`.
* A `package-info.java` for every package.
* Generation: `./mvnw javadoc:javadoc` or `javadoc -d docs -sourcepath src/main/java -subpackages pl.mini.calc` — **without warnings** (`-Xdoclint:all`).
* Bonus (JDK 23+): rewrite one class's documentation with `///` Markdown comments.

Commit (without the generated `docs/`), tag it `lab17` and push.
