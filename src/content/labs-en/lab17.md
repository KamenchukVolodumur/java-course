---
title: Lab 17: Language Features — an Expression Calculator with Variables
description: An expression tree of sealed records with compact constructors and withers, evaluation and simplification with pattern matching (record patterns, when, exhaustiveness, dominance); custom checked and unchecked exceptions with cause chains, Optional instead of null; functional interfaces, composition and method references; events with listeners and PropertyChangeSupport; AutoCloseable, try-with-resources, suppressed exceptions and Cleaner; locale-aware number and date formatting, Formattable; Javadoc documentation.
---

## Before You Start

> [!NOTE]
> **Lectures:** 05.1 "Functional Interfaces and Lambdas", 05.2 "Events", 05.3 "Resource Management", 05.4 "Javadoc", 05.5 "Formatting", 05.6 "null and Optional", 05.7 "Records", 05.8 "Exceptions", 05.9 "Pattern Matching" · **Time:** 3 h · **Points:** 10

You will write a calculator that parses a string such as `2 * (x + 3) - sqrt(16)`, builds an expression tree, simplifies and evaluates it, notifies listeners about results, keeps a log and formats numbers for different locales.

```text
src/main/java/pl/mini/calc/
├── CalcDemo.java
├── expr/      Expr (sealed), Num, Var, Neg, Bin, Call, Op, Printer, Simplifier
├── eval/      Env, Evaluator, Functions, EvalException
├── parse/     Lexer, Parser, ParseException
├── events/    EvaluationEvent, EvaluationListener, Calculator
├── io/        HistoryLog
├── format/    ResultFormatter
└── package-info.java (in every package)
```

### Rules

* JDK **21+**. No third-party libraries.
* No public method returns `null`: a missing value is an `Optional`, an error is an exception.
* Every public type and method has Javadoc (stage 4).

## A Quick Theory Recap

```java
sealed interface Expr permits Num, Var, Neg, Bin, Call { }
record Num(double value) implements Expr {
    Num { if (!Double.isFinite(value)) throw new IllegalArgumentException("not finite: " + value); }
}
record Bin(Op op, Expr left, Expr right) implements Expr {
    Bin withLeft(Expr l) { return new Bin(op, l, right); }        // wither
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

### The Expression Tree

* `enum Op { ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3) }` with a symbol, a precedence and a method `double apply(double a, double b)`. Division by zero → `EvalException("division by zero")`.
* Records `Num`, `Var` (the name is a non-empty identifier, checked in the compact constructor), `Neg`, `Bin`, `Call(String function, Expr argument)`. All fields are non-null (`Objects.requireNonNull`).
* An additional constructor `Num(int value)` and a static factory `Expr.parse(String)` (delegates to the parser from stage 2).

### Printer

`String print(Expr e)` prints an expression with the **minimal** number of parentheses, taking precedence and associativity into account: `Bin(MUL, Bin(ADD, x, 3), 2)` → `(x + 3) * 2`; `Bin(SUB, a, Bin(SUB, b, c))` → `a - (b - c)`; `Bin(ADD, a, Bin(ADD, b, c))` → `a + b + c`.

### Simplifier

`Expr simplify(Expr e)` — recursively, with a `switch` using **nested** record patterns and `when`:

| Rule | Example |
| --- | --- |
| constant folding | `2 + 3` → `5` |
| `x * 1`, `1 * x`, `x + 0`, `0 + x`, `x - 0`, `x / 1`, `x ^ 1` → `x` | `y * 1 + 0` → `y` |
| `x * 0`, `0 * x` → `0` | |
| `x - x` → `0` (for identical `Var`s) | |
| `-(-x)` → `x`, `-(Num v)` → `Num(-v)` | |

❓ In `NOTES.md`:

* Put the branch `case Bin b -> ...` **before** `case Bin(Op op, Num(var v), var r) when v == 0 -> ...`. What does the compiler say (dominance)? And if the first branch had a `when` — does the answer change?
* Add a new record `Abs` to `Expr` without changing `eval`. What happens and why is this an advantage of `sealed` + an exhaustive `switch` over a chain of `instanceof`?
* Explain how `case Num(var v)` relates to the accessor method `value()`. Is it called?
* In `Simplifier`, use a **local record** `record Pair(Expr l, Expr r) {}` to match both operands at once: `switch (new Pair(l, r)) { case Pair(Num(var a), Num(var b)) -> ...}`.

## Stage 2: Parsing, Exceptions and Optional (2 pts)

### Parser

Recursive descent: `expr := term (('+'|'-') term)*`, `term := unary (('*'|'/') unary)*`, `unary := '-' unary | power`, `power := primary ('^' unary)?`, `primary := number | identifier | identifier '(' expr ')' | '(' expr ')'`.

* `ParseException extends Exception` (**checked**) with a `position` field and the message `"expected ')' at position 10"`. The parser methods declare `throws ParseException`.
* `EvalException extends RuntimeException` (**unchecked**) with constructors `(String)` and `(String, Throwable cause)`.
* `Functions.get(name)` throws `EvalException("unknown function: foo")` for an unknown function, wrapping the internal `NoSuchElementException` as its **cause**. In `CalcDemo`, print the chain of causes with `getCause()`.
* ❓ Explain why `ParseException` is checked and `EvalException` unchecked. Give one argument for and one against each decision.

### Env and Optional

* `Env` keeps variables in a `Map<String, Double>`; `Optional<Double> lookup(String name)`, `OptionalDouble lookupDouble(String)`, `Env with(String name, double value)` — a **new** immutable `Env`.
* Nowhere use `optional.get()` without a check, `Optional` as a field or a parameter, or `optional.isPresent() ? optional.get() : ...` — use `orElse`, `orElseGet`, `orElseThrow`, `map`, `filter`, `ifPresentOrElse`, `or` instead.
* `double sumDefined(List<Double> values)` — sums the values, skipping `null` elements (missing values for primitives); `Objects.requireNonNullElse` for defaults.
* ❓ Why should you not write `Optional<List<Double>>` and what should you return instead?

### Check

| Input | Result |
| --- | --- |
| `2 * (x + 3) - sqrt(16)` with `x = 4` | `10.0` |
| `2 ^ 3 ^ 2` | `512.0` (right-associative) |
| `-x ^ 2` with `x = 3` | `-9.0` |
| `2 * (3 + 4` | `ParseException`: `expected ')' at position 10` |
| `y + 1` with an empty `Env` | `EvalException`: `unknown variable: y` |
| `1 / (x - x)` with `x = 1` | `EvalException`: `division by zero` |

## Stage 3: Functional Interfaces and Events (2 pts)

### Functions

* `Functions` is a registry `Map<String, DoubleUnaryOperator>`: `sqrt`, `abs`, `sin`, `cos`, `ln` via **method references** (`Math::sqrt`, ...).
* `register(String name, DoubleUnaryOperator f)` and `compose(String newName, String first, String second)` — a new function as `first.andThen(second)`. Check: `compose("sqrtabs", "abs", "sqrt")` → `sqrtabs(-16) = 4`.
* Your own `@FunctionalInterface interface DoubleTriOperator { double apply(double a, double b, double c); }` for the function `clamp(x, lo, hi)`. ❓ What happens if you add a second abstract method to the interface?
* `Supplier<Env> defaults`, `Predicate<Expr> isConstant`, `Function<Expr, String> printer`, `BiFunction<Expr, Env, Double> evaluator` — use each at least once in `CalcDemo`.
* ❓ Give an example of a lambda capturing the loop variable of `for (int i ...)` and explain the compile error. How does a lambda differ from an anonymous class regarding `this`?

### Events

* `record EvaluationEvent(String input, double result, Duration elapsed)`.
* `interface EvaluationListener { void onEvaluated(EvaluationEvent e); default void onError(String input, Exception ex) {} }`.
* `Calculator` (the publisher): `AutoCloseable subscribe(EvaluationListener l)` returns a handle whose `close()` unsubscribes the listener. Listeners are stored in a `CopyOnWriteArrayList`. An exception in one listener does **not** stop delivery to the others.
* A `precision` property (digits after the decimal point) with `PropertyChangeSupport`: `addPropertyChangeListener`, a `"precision"` event with the old and new values.
* ❓ What happens to a listener object that subscribed and never unsubscribed while the publisher lives longer? How does the `AutoCloseable` handle help avoid it?

## Stage 4: Resources, Formatting, Javadoc (3 pts)

### HistoryLog — AutoCloseable

* `HistoryLog(Path file)` opens a `BufferedWriter` in append mode and writes lines like `2025-03-01 12:00:05 | 2 + 2 = 4` (`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")`, numbers in `Locale.ROOT`).
* `close()` is idempotent (a second call does nothing), and writing after closing → `IllegalStateException`.
* A **Cleaner** as a safety net: if a `HistoryLog` becomes unreachable without `close()`, the cleaning action prints `HistoryLog was not closed!` to stderr. The action must not reference the `HistoryLog` itself (otherwise it never becomes unreachable) — move the state into a static nested class.
* Suppressed: write a test resource whose `try` body and `close()` both throw. Show that the primary exception comes from the body and the `close()` exception is available via `getSuppressed()`. ❓ How does the compiler expand try-with-resources (schematically) and why does the old `try/finally` with `close()` in `finally` lose the primary exception?
* In a `finally` block (not try-with-resources) in `CalcDemo`, print the total running time. ❓ What happens if `finally` contains `return`?

### ResultFormatter

* `String format(double v, Locale locale)` via `NumberFormat.getInstance(locale)` with the current `precision`: for `1234567.891` — `1,234,567.891` (en-US), `1.234.567,891` (de-DE), `1 234 567,891` (uk-UA). ❓ Check the code of the separator character for uk-UA — is it a regular space?
* `String formatMachine(double v)` — `Locale.ROOT`, no grouping: for CSV/the log.
* `DecimalFormat("#,##0.00")` with modified `DecimalFormatSymbols` (grouping separator `'`) → `1'234'567.89`; the scientific format `0.###E0` → `1.235E6`; percentages via `getPercentInstance`.
* `Num implements Formattable`: `String.format("%s", num)` → `3.5`, `String.format("%#s", num)` (the ALTERNATE flag) → `Num[3.5]`, width and alignment (`%-8s`) are respected.
* Date and time: `ofLocalizedDateTime(FormatStyle.MEDIUM)` for uk-UA and en-US, a custom pattern `"EEEE, d MMMM yyyy"` with a locale.

### Javadoc

* Document all public types and methods: `@param`, `@return`, `@throws`, inline `{@code ...}`, `{@link Expr}`, `@see`, an example via `{@snippet : ...}`, the special characters `&lt;` and `&amp;`.
* In `Printer` and `Simplifier`, overridden interface methods use `{@inheritDoc}`.
* A `package-info.java` for every package.
* Generate HTML: `./mvnw javadoc:javadoc` or `javadoc -d docs -sourcepath src/main/java -subpackages pl.mini.calc`. The documentation build must pass **without warnings** (`-Xdoclint:all`).
* Bonus (JDK 23+): rewrite the documentation of one class with `///` Markdown comments.

Commit (without the generated `docs/`), tag it `lab17` and push.
