---
title: Lab 17: Language Features — an Expression Calculator with Variables
description: An expression tree of sealed records with compact constructors and withers, evaluation and simplification with pattern matching (record patterns, when, exhaustiveness, dominance); custom checked and unchecked exceptions with cause chains, Optional instead of null; functional interfaces, composition and method references; events with listeners and PropertyChangeSupport; AutoCloseable, try-with-resources, suppressed exceptions and Cleaner; locale-aware number and date formatting, Formattable; Javadoc documentation.
---

## Before You Start

You will write a calculator that parses a string such as `2 * (x + 3) - sqrt(16)`, builds an expression tree, simplifies and evaluates it, notifies listeners about the results, keeps a log and formats numbers for different locales.

```text
src/main/java/pl/mini/calc/
├── CalcDemo.java
├── CalcChecks.java   ← given: checks for the stages (uncomment one by one)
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
* After each stage, uncomment its `STAGE N` block in `CalcChecks` and run `main`.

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

## Stage 1: Records and Pattern Matching

### 1.1. The Expression Tree

**Op**

`enum Op { ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3) }`:

* fields — the symbol and the precedence;
* `double apply(double a, double b)` — applies the operation to two numbers: `MUL.apply(3, 4)` → `12.0`, `POW.apply(2, 10)` → `1024.0`;
* division by zero → `EvalException("division by zero")`;
* only `POW` is right-associative: `2 ^ 3 ^ 2 = 2 ^ (3 ^ 2)`.

**Records**

| Record | What it stands for | Requirements |
| --- | --- | --- |
| `Num(double value)` | a number: `3.5` | finite numbers only, otherwise `IllegalArgumentException`; an extra constructor `Num(int value)` |
| `Var(String name)` | a variable: `x` | the name is a non-empty identifier: a letter, then letters, digits or `_` (checked in the compact constructor) |
| `Neg(Expr inner)` | unary minus: `-x` | |
| `Bin(Op op, Expr left, Expr right)` | a binary operation: `x + 3` | |
| `Call(String function, Expr argument)` | a function call: `sqrt(16)` | |

All fields are non-null (`Objects.requireNonNull`). A static factory `Expr.parse(String)` delegates to the stage 2 parser.

**Evaluator**

`static double eval(Expr e, Env env)` computes the value of the expression, taking variable values from `env`: `2 * (x + 3) - sqrt(16)` with `x = 4` → `10.0`. An unknown variable → `EvalException("unknown variable: y")`. The implementation is an exhaustive `switch` without `default` (see "A Quick Theory Recap").

**Reading:** [Records → The Compact Constructor](#05-records/sec-1-h0) · [Records → Additional Constructors](#05-records/sec-1-h1) · [Pattern Matching → Exhaustiveness and Sealed Hierarchies](#05-pattern-matching/sec-5)

### 1.2. Printer

`String print(Expr e)` turns the tree back into a string: operations with spaces around them (`x + 3`), functions as `sqrt(x)`. It prints the expression with the **minimum** number of parentheses, respecting precedence and associativity:

| Tree | Result |
| --- | --- |
| `Bin(MUL, Bin(ADD, x, 3), 2)` | `(x + 3) * 2` |
| `Bin(SUB, a, Bin(SUB, b, c))` | `a - (b - c)` |
| `Bin(ADD, a, Bin(ADD, b, c))` | `a + b + c` |

**Reading:** [Pattern Matching → Record Patterns](#05-pattern-matching/sec-4) · [Enumerations (enum) → Fields, Constructors and Methods](#04-enums/sec-2)

### 1.3. Simplifier

`Expr simplify(Expr e)` returns a **new** expression equivalent to `e` but simpler: it simplifies the operands first, then applies the rules from the table to the node itself. Implement it recursively, with a `switch` over **nested** record patterns and `when`:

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

**Reading:** [Pattern Matching → Record Patterns](#05-pattern-matching/sec-4) · [Pattern Matching → when Guards](#05-pattern-matching/sec-3) · [Records → Local Records Instead of Anonymous Types](#05-records/sec-4)

### 1.4. A New Abs Node

1. Add `record Abs(Expr inner)` to the `permits` clause of `Expr`.
2. Compile: the compiler itself points at every `switch` that is no longer exhaustive.
3. Complete `eval`, `Printer` (`|x - 3|`) and `Simplifier` (`|Num v|` → `Num(|v|)`, `||x||` → `|x|`).
4. Parser: `abs(...)` is still parsed as a `Call`; `Simplifier` turns `Call("abs", e)` into `Abs(e)`.

**Reading:** [Pattern Matching → Exhaustiveness and Sealed Hierarchies](#05-pattern-matching/sec-5) · [Pattern Matching → Dominance of Branches](#05-pattern-matching/sec-6)

## Stage 2: Parsing, Exceptions and Optional

### 2.1. Parser — Recursive Descent

`static Expr parse(String input) throws ParseException` turns a string into an expression tree: `"2 * (x + 3)"` → `Bin(MUL, Num(2), Bin(ADD, Var(x), Num(3)))`. Spaces between elements do not matter. A syntax error (an unclosed parenthesis, an operator without an operand, an unknown character) → `ParseException` with the error position: `"2 * (3 + 4"` → `"expected ')' at position 10"`.

The `Lexer` first splits the string into tokens (numbers, identifiers, operators, parentheses) with their positions, and the `Parser` builds the tree from them by the grammar (`^` is right-associative: `2 ^ 3 ^ 2` → `512`; `-x ^ 2` with `x = 3` → `-9`):

```text
expr    := term (('+'|'-') term)*
term    := unary (('*'|'/') unary)*
unary   := '-' unary | power
power   := primary ('^' unary)?
primary := number | identifier | identifier '(' expr ')' | '(' expr ')'
```

**Reading:** [Exceptions → Checked and Unchecked](#05-exceptions/sec-1) · [Exceptions → Throwing Exceptions](#05-exceptions/sec-3)

### 2.2. Exceptions

| Class | Kind | Requirements |
| --- | --- | --- |
| `ParseException extends Exception` | **checked** | a `position` field; the message `"expected ')' at position 10"`; parser methods declare `throws ParseException` |
| `EvalException extends RuntimeException` | **unchecked** | constructors `(String)` and `(String, Throwable cause)` |

`Functions.get(name)` throws `EvalException("unknown function: foo")` for an unknown function, wrapping the inner `NoSuchElementException` as the **cause**. In `CalcDemo` print the cause chain via `getCause()`.

**Reading:** [Exceptions → Custom Exception Types](#05-exceptions/sec-5) · [Exceptions → Rethrowing and Cause Chains](#05-exceptions/sec-4) · [Exceptions → Checked and Unchecked](#05-exceptions/sec-1)

### 2.3. Env and Optional

`Env` is an immutable set of variable values. `Env.empty()` has no variables.

| Method | What it does | Requirements |
| --- | --- | --- |
| `Optional<Double> lookup(String name)` | the variable's value, or `Optional.empty()` if there is none | variables live in a `Map<String, Double>` |
| `OptionalDouble lookupDouble(String name)` | the same, as an `OptionalDouble` | |
| `Env with(String name, double value)` | returns a **new** `Env` with the variable added (or replaced); the old one is unchanged | |
| `double sumDefined(List<Double> values)` | the sum of the list's elements without `null`s: `[1.0, null, 2.5]` → `3.5` | `Objects.requireNonNullElse` |
| `List<String> variables(Expr e)` | the expression's variable names in order of appearance, without repeats: `x * y + x` → `[x, y]` | none — an **empty list**, not an `Optional` |

Forbidden:

* `optional.get()` without a check;
* `Optional` as a field or a parameter;
* `optional.isPresent() ? optional.get() : ...`.

Use `orElse`, `orElseGet`, `orElseThrow`, `map`, `filter`, `ifPresentOrElse`, `or` instead.

**Reading:** [null and Optional → Working without Unwrapping](#05-null-optional/sec-2-h2) · [null and Optional → Anti-Patterns](#05-null-optional/sec-2-h3) · [null and Optional → Replacements for null Operators](#05-null-optional/sec-3)

### Check

Uncomment the `STAGE 2` block in `CalcChecks` and run `main`: every line prints `OK`, `FAIL` (with the expected and the actual value) or `TODO`.

## Stage 3: Functional Interfaces and Events

### 3.1. Functions — a Function Registry

A `Map<String, DoubleUnaryOperator>` with `sqrt`, `abs`, `sin`, `cos`, `ln` via **method references** (`Math::sqrt`, ...).

| Method | What it does | Requirements |
| --- | --- | --- |
| `DoubleUnaryOperator get(String name)` | returns the function by name | unknown → `EvalException` (see 2.2) |
| `void register(String name, DoubleUnaryOperator f)` | adds (or replaces) a function: after `register("twice", v -> 2 * v)` the expression `twice(3)` gives `6` | |
| `void compose(String newName, String first, String second)` | registers under `newName` the function "first `first`, then `second`": `compose("sqrtabs", "abs", "sqrt")` → `sqrtabs(-16) = 4` | `first.andThen(second)` |

Your own interface for a `clamp(x, lo, hi)` function:

```java
@FunctionalInterface
interface DoubleTriOperator { double apply(double a, double b, double c); }
```

**Reading:** [Functional Interfaces and Lambdas → Method References](#05-functional-interfaces/sec-3-h1) · [Functional Interfaces and Lambdas → Function Composition](#05-functional-interfaces/sec-2) · [Functional Interfaces and Lambdas → Functional Interfaces](#05-functional-interfaces/sec-0)

### 3.2. Standard Functional Interfaces

Use each at least once in `CalcDemo`:

| Interface | What for |
| --- | --- |
| `Supplier<Env>` | default variables |
| `Predicate<Expr>` | `isConstant` |
| `Function<Expr, String>` | `printer` |
| `BiFunction<Expr, Env, Double>` | `evaluator` |

**Reading:** [Functional Interfaces and Lambdas → The Standard java.util.function Interfaces](#05-functional-interfaces/sec-1)

### 3.3. Events

```java
record EvaluationEvent(String input, double result, Duration elapsed) { }

interface EvaluationListener {
    void onEvaluated(EvaluationEvent e);
    default void onError(String input, Exception ex) { }
}
```

`Calculator` — the event publisher:

* `double evaluate(String input, Env env) throws ParseException` parses and evaluates the string, returns the result and notifies the listeners: success → `onEvaluated` with the input, the result and the duration; an error → `onError`, after which the exception is rethrown;
* `AutoCloseable subscribe(EvaluationListener l)` returns a handle; its `close()` unsubscribes the listener;
* `int listenerCount()`;
* listeners live in a `CopyOnWriteArrayList`;
* an exception from one listener does **not** stop delivery to the others.

**Reading:** [Events](#05-events/sec-0) · [Events → Thread Safety and Dispatch Behavior](#05-events/sec-2) · [Events → Memory Leaks](#05-events/sec-3)

### 3.4. The precision Property

`Calculator.setPrecision(int precision)` sets the number of decimal places in results and notifies listeners via `PropertyChangeSupport`: `addPropertyChangeListener`, a `"precision"` event with the old and new value.

**Reading:** [Events → PropertyChangeSupport](#05-events/sec-4)

### Tests

| Test | What to check |
| --- | --- |
| `unsubscribe()` | after `try (var h = calc.subscribe(l)) { ... }` `listenerCount()` is back to 0 and the next evaluation does not reach `l` |
| `failingListener()` | the first listener throws — the second one still receives the event |
| `precisionEvent()` | the listener receives the old and the new value |

## Stage 4: Resources, Formatting, Javadoc

### 4.1. HistoryLog — AutoCloseable

A calculation log: `void write(String input, double result)` appends one line with the time, the expression and the result to the file.

* `HistoryLog(Path file)` opens a `BufferedWriter` in append mode.
* Line format: `2025-03-01 12:00:05 | 2 + 2 = 4` (`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")`, numbers in `Locale.ROOT`).
* `close()` is idempotent; writing after close → `IllegalStateException`.

**A Cleaner as a safety net.** If a `HistoryLog` becomes unreachable without `close()`, the cleaning action prints `HistoryLog was not closed!` to stderr. The action must not reference the `HistoryLog` itself — move the state into a static nested class.

**Reading:** [Resource Management → Implementing AutoCloseable](#05-resource-management/sec-2) · [Resource Management → Cleaner: a Safety Net for a Forgotten close](#05-resource-management/sec-3)

### 4.2. Suppressed Exceptions

1. Write a test resource where both the `try` body and `close()` throw.
2. A `tryWithResources()` test: the primary exception comes from the body, the `close()` exception is in `getSuppressed()`.
3. A `runManually(...)` method: the same **without** try-with-resources, using `try/catch/finally` and `addSuppressed`. A `manualEquivalent()` test checks that the result is the same.

In `CalcDemo` print the total running time in a `finally` block.

**Reading:** [Resource Management → How the Compiler Expands try-with-resources](#05-resource-management/sec-1-h0) · [Exceptions → Useful Throwable Methods](#05-exceptions/sec-7)

### 4.3. ResultFormatter

`new ResultFormatter(int precision)` formats results for people and for machines; `precision` is the maximum number of decimal places.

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

**Reading:** [Formatting Numbers: NumberFormat](#05-formatting/sec-2) · [Formatting → Custom Patterns: DecimalFormat](#05-formatting/sec-2-h0) · [Formatting → Modified Locale Symbols](#05-formatting/sec-2-h1)

### 4.4. Formattable

`Num implements Formattable`:

| Call | Result |
| --- | --- |
| `String.format("%s", num)` | `3.5` |
| `String.format("%#s", num)` (the ALTERNATE flag) | `Num[3.5]` |
| `String.format("[%-8s]", num)` | `[3.5     ]` |

**Reading:** [Formatting → Custom Types: the Formattable Interface](#05-formatting/sec-3)

### 4.5. Date and Time

* `ofLocalizedDateTime(FormatStyle.MEDIUM)` for uk-UA and en-US;
* a custom pattern `"EEEE, d MMMM yyyy"` with a locale.

**Reading:** [Formatting → Standard Formats](#05-formatting/sec-4-h0) · [Formatting → Custom Patterns](#05-formatting/sec-4-h1)

### 4.6. Javadoc

* All public types and methods: `@param`, `@return`, `@throws`, `{@code ...}`, `{@link Expr}`, `@see`, an example via `{@snippet : ...}`, the special characters `&lt;` and `&amp;`.
* Overridden methods in `Printer` and `Simplifier` — `{@inheritDoc}`.
* A `package-info.java` for every package.
* Generation: `./mvnw javadoc:javadoc` or `javadoc -d docs -sourcepath src/main/java -subpackages pl.mini.calc` — **without warnings** (`-Xdoclint:all`).
* Bonus (JDK 23+): rewrite one class's documentation with `///` Markdown comments.

Commit (without the generated `docs/`), tag it `lab17` and push.

**Reading:** [Javadoc → Block Tags](#05-javadoc/sec-1) · [Javadoc → Inline Tags](#05-javadoc/sec-2) · [Javadoc → Package and Module Documentation](#05-javadoc/sec-7) · [Javadoc → Generating Documentation](#05-javadoc/sec-8)
