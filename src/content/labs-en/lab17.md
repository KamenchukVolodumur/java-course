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
├── eval/      Env, Evaluator, Functions, DoubleTriOperator, EvalException
├── parse/     Lexer, Parser, ParseException
├── events/    EvaluationEvent, EvaluationListener, Calculator
├── io/        HistoryLog
├── format/    ResultFormatter
└── package-info.java (in every package)
src/test/java/pl/mini/calc/
├── CalcTest.java       ← given
└── LanguageTest.java   ← yours: the tests from stages 3 and 4
```

### Rules

* JDK **21+**. No third-party libraries.
* No public method returns `null`: a missing value is an `Optional` or an empty collection, an error is an exception.
* Every public type and method has Javadoc (stage 4).
* After each stage, uncomment its `STAGE N` block in `CalcChecks` and run `main`.
* Some classes and methods are not in the starter, you create them yourself: `Abs` (1.4), the second `EvalException` constructor (2.2), `Env.variables` (2.3), `DoubleTriOperator` (3.1), `Calculator.listenerCount` (3.3), `LanguageTest` and every `package-info.java`.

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
* division by zero → `EvalException("division by zero")`. Check `b == 0` yourself: for `double` Java throws nothing and returns `Infinity` or `NaN`;
* only `POW` is right-associative: `2 ^ 3 ^ 2 = 2 ^ (3 ^ 2)`.

**Records**

| Record | What it stands for | Requirements |
| --- | --- | --- |
| `Num(double value)` | a number: `3.5` | finite numbers only, otherwise `IllegalArgumentException`; an extra constructor `Num(int value)` |
| `Var(String name)` | a variable: `x` | the name is a non-empty identifier: a Latin letter, then Latin letters, digits or `_` (checked in the compact constructor), otherwise `IllegalArgumentException`: `""`, `"2x"` |
| `Neg(Expr inner)` | unary minus: `-x` | |
| `Bin(Op op, Expr left, Expr right)` | a binary operation: `x + 3` | the withers `withLeft(Expr)` and `withRight(Expr)` return a **new** `Bin` with one operand replaced |
| `Call(String function, Expr argument)` | a function call: `sqrt(16)` | |

All fields are non-null (`Objects.requireNonNull` in the compact constructor): `new Neg(null)` and `new Var(null)` → `NullPointerException`. In `Var` check for `null` **before** checking the name's format. A static factory `Expr.parse(String)` delegates to the stage 2 parser.

**Evaluator**

`static double eval(Expr e, Env env)` computes the value of the expression, taking variable values from `env`: `2 * (x + 3) - sqrt(16)` with `x = 4` → `10.0`. An unknown variable → `EvalException("unknown variable: y")`. The implementation is an exhaustive `switch` without `default` (see "A Quick Theory Recap").

> **Note:** you write `eval` now, but it only starts working in stage 2: it needs `Env.lookup` and `Functions.get`, which still throw `UnsupportedOperationException("TODO")`. The `STAGE 1` block does not call it.

**Reading:** [Records → The Compact Constructor](#05-records/sec-1-h0) · [Records → Additional Constructors](#05-records/sec-1-h1) · [Records → "Changing" without Changing: Withers](#05-records/sec-2) · [Pattern Matching → Exhaustiveness and Sealed Hierarchies](#05-pattern-matching/sec-5)

### 1.2. Printer

`String print(Expr e)` turns the tree back into a string: operations with spaces around them (`x + 3`), functions as `sqrt(x)`. It prints the expression with the **minimum** number of parentheses, respecting precedence and associativity:

| Tree | Result |
| --- | --- |
| `Bin(MUL, Bin(ADD, x, 3), 2)` | `(x + 3) * 2` |
| `Bin(SUB, a, Bin(SUB, b, c))` | `a - (b - c)` |
| `Bin(ADD, a, Bin(ADD, b, c))` | `a + b + c` |
| `Bin(SUB, Bin(SUB, a, b), c)` | `a - b - c` |
| `Bin(POW, 2, Bin(POW, 3, 2))` | `2 ^ 3 ^ 2` |
| `Bin(POW, Bin(POW, 2, 3), 2)` | `(2 ^ 3) ^ 2` |
| `Neg(Bin(ADD, x, 1))` | `-(x + 1)` |
| `Neg(Bin(POW, x, 2))` | `-x ^ 2` |
| `Bin(POW, Neg(x), 2)` | `(-x) ^ 2` |

When an operand gets parentheses:

| Where the operand is | Parentheses are needed if |
| --- | --- |
| left operand of a `Bin` | it is a `Bin` with a **lower** precedence; for `POW` — also another `POW`, a `Neg` or a negative `Num` |
| right operand of a `Bin` | it is a `Bin` with a **lower** precedence, or with the **same** one if the outer operation is `SUB` or `DIV` |
| operand of a `Neg` | it is a `Bin` other than `POW` |
| argument of a `Call` | never: the call already has parentheses |

Print whole numbers without `.0`: `Num(3)` → `3`, `Num(2.5)` → `2.5`. `String.valueOf(3.0)` gives `3.0`, so handle whole values separately.

**Reading:** [Pattern Matching → Record Patterns](#05-pattern-matching/sec-4) · [Enumerations (enum) → Fields, Constructors and Methods](#04-enums/sec-2)

### 1.3. Simplifier

`Expr simplify(Expr e)` returns a **new** expression equivalent to `e` but simpler: it simplifies the operands first, then applies the rules from the table to the node itself. Implement it recursively, with a `switch` over **nested** record patterns and `when`:

| Rule | Example |
| --- | --- |
| constant folding | `2 + 3` → `5` |
| `x * 1`, `1 * x`, `x + 0`, `0 + x`, `x - 0`, `x / 1`, `x ^ 1` → `x` | `y * 1 + 0` → `y` |
| `x * 0`, `0 * x` → `0` | |
| `x - x` → `0` (for equal `Var`s) | |
| `-(-x)` → `x`, `-(Num v)` → `Num(-v)` | `-(3)` → `-3` |

An example where several rules work together: `(x + 0) * (2 + 3)` → `x * 5`. If no rule applies, the result is the same node with simplified operands.

To match both operands at once, use a **local record**:

```java
record Pair(Expr l, Expr r) {}
switch (new Pair(l, r)) {
    case Pair(Num(var a), Num(var b)) when ... -> ...                     // constant folding
    case Pair(var x, Num(var b)) when op == Op.MUL && b == 1 -> x;        // x * 1
    ...
    case Pair(var x, var y) -> new Bin(op, x, y);                         // no rule applied
}
```

What to watch out for:

* The last branch, without `when`, is required: branches with `when` do not make a `switch` exhaustive. Put it above the others and you get a compile error (dominance).
* Do **not** fold constants if it is a division by zero or the result is infinite: `1 / 0` and `10 ^ 400` stay as they are. Otherwise `simplify` throws, while reporting the error is the job of `eval`.
* In a `Call` only the argument is simplified: `sqrt(8 * 2)` → `sqrt(16)`, not `4`.
* `x / x` is not simplified: `x` may be zero.

> **Trap:** `-0.0` and `0.0` are equal for `==` but **not** for a record's `equals`: `new Num(-0.0).equals(new Num(0))` → `false`. So for `-(0)` return `new Num(0)`, not `new Num(-v)`.

**Reading:** [Pattern Matching → Record Patterns](#05-pattern-matching/sec-4) · [Pattern Matching → when Guards](#05-pattern-matching/sec-3) · [Records → Local Records Instead of Anonymous Types](#05-records/sec-4)

### 1.4. A New Abs Node

`Abs` is the absolute value of an expression. The point of this step is to see how `sealed` helps you extend a hierarchy: the compiler reminds you of the places you forgot.

1. Create `record Abs(Expr inner) implements Expr` (the field is non-null) and add `Abs` to the `permits` clause of `Expr`.
2. Compile without changing anything else. The expected error: `the switch expression does not cover all possible input values`. Maven may show only **one** such file at a time: fix it and compile again until there are no errors left.
3. Complete every `switch`:
   * `eval` — `Math.abs` of the operand's value;
   * `Printer` — `|x - 3|`, no parentheses needed inside;
   * `Simplifier` — simplifies the operand first, then `|Num v|` → `Num(|v|)` and `||x||` → `|x|`.
4. The parser does not change: `abs(...)` is still parsed as a `Call`. It is `Simplifier` that turns it into an `Abs`: `Call("abs", e)` → `Abs(e)`, after which the `Abs` rules apply. So `abs(x - 3)` → `|x - 3|`, and `abs(0 - 3)` → `3`.

> **Note:** if a `switch` over `Expr` has a `default`, the compiler will **not** warn you about it, and the new node silently falls into `default`. That is why we do not use `default` here.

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

From the grammar to the code:

* Each rule is a separate private method: `expr()`, `term()`, `unary()`, `power()`, `primary()`. A rule's name on the right-hand side is a call to that method.
* `( ... )*` is a `while` loop. The new tree becomes the **left** operand of the next one: `1 - 2 - 3` → `Bin(SUB, Bin(SUB, 1, 2), 3)`.
* `( ... )?` is a single `if`. Recursion makes `^` right-associative: the exponent is parsed by `unary()`, so `2 ^ -x` is a valid expression too.
* A number is digits with an optional fractional part: `3`, `3.14`. The forms `.5`, `3.` and `1e3` are not supported. The minus is not part of the number: `-3` → `Neg(Num(3))`.
* An identifier follows the same rules as the name in `Var`.

**The error position** is the zero-based index of the character where the unexpected token starts. If the string ended too early, the position equals its length.

| Input | Position | Why |
| --- | --- | --- |
| `"2 * (3 + 4"` | 10 | the string ended but the parenthesis is not closed; the message is exactly `expected ')' at position 10` |
| `"2 +"` | 3 | no right operand |
| `""` | 0 | no operand at all |
| `"2 $ 3"` | 2 | the unknown character `$` |
| `"2 3"` | 2 | an extra token after the expression |
| `"2 + 3)"` | 5 | an extra parenthesis after the expression |

Except for the first row, the message text is up to you.

> **Trap:** the last two cases are easy to miss. `expr()` parses the `2` and finishes happily, and the `3` is lost. So after `expr()` the `parse` method must check that there are no tokens left.

**Reading:** [Exceptions → Checked and Unchecked](#05-exceptions/sec-1) · [Exceptions → Throwing Exceptions](#05-exceptions/sec-3)

### 2.2. Exceptions

| Class | Kind | Requirements |
| --- | --- | --- |
| `ParseException extends Exception` | **checked** | given: a `position` field; the constructor appends `" at position 10"` **itself**, so pass only `"expected ')'"` and the position; parser methods declare `throws ParseException` |
| `EvalException extends RuntimeException` | **unchecked** | constructors `(String)` and `(String, Throwable cause)` |

`Functions.get(name)` throws `EvalException("unknown function: foo")` for an unknown function, wrapping the inner `NoSuchElementException` as the **cause**:

1. a private method looks the function up in the registry and throws `NoSuchElementException` if it is not there;
2. `get` catches it and throws `new EvalException("unknown function: " + name, e)`. If you forget the `e`, `getCause()` returns `null` and the cause is lost.

> **Note:** you need `Functions.get` and the registry with its five functions (step 3.1) already now: `sqrt(16)` and `foo(1)` are in the `STAGE 2` block. `register` and `compose` are left for stage 3.

In `CalcDemo` print the cause chain: follow `getCause()` in a loop until you get `null`. For `foo(1)` you should see two lines (the text of the second one is up to you):

```text
pl.mini.calc.eval.EvalException: unknown function: foo
java.util.NoSuchElementException: no function in the registry: foo
```

**Reading:** [Exceptions → Custom Exception Types](#05-exceptions/sec-5) · [Exceptions → Rethrowing and Cause Chains](#05-exceptions/sec-4) · [Exceptions → Checked and Unchecked](#05-exceptions/sec-1)

### 2.3. Env and Optional

`Env` is an immutable set of variable values. `Env.empty()` has no variables.

| Method | What it does | Requirements |
| --- | --- | --- |
| `Optional<Double> lookup(String name)` | the variable's value, or `Optional.empty()` if there is none | variables live in a `Map<String, Double>` |
| `OptionalDouble lookupDouble(String name)` | the same, as an `OptionalDouble` | |
| `Env with(String name, double value)` | returns a **new** `Env` with the variable added (or replaced); the old one is unchanged | |
| `static double sumDefined(List<Double> values)` | the sum of the list's elements without `null`s: `[1.0, null, 2.5]` → `3.5` | `Objects.requireNonNullElse` |
| `static List<String> variables(Expr e)` | the expression's variable names in order of appearance, without repeats: `x * y + x` → `[x, y]` | none — an **empty list**, not an `Optional` |

Hints:

* `with` copies the `Map`, changes the copy and creates a new `Env` from it. If you change the existing `Map`, the `Env is immutable` check prints `FAIL`.
* `lookup` is `Optional.ofNullable(...)`: `Map.get` returns `null` for a missing key, and `Optional.of(null)` throws `NullPointerException`.
* Build `lookupDouble` from `lookup` with `map(OptionalDouble::of)` and `orElseGet(OptionalDouble::empty)`.
* In `sumDefined` the loop variable is a `Double`, not a `double`: unboxing `null` throws `NullPointerException`. Use `Arrays.asList` for test data, because `List.of` does not accept `null`.
* `variables` walks the tree recursively with a `switch` (do not forget `Abs`) and collects the names in a `LinkedHashSet`: it keeps the order and drops repeats.

Forbidden:

* `optional.get()` without a check;
* `Optional` as a field or a parameter;
* `optional.isPresent() ? optional.get() : ...`.

Use `orElse`, `orElseGet`, `orElseThrow`, `map`, `filter`, `ifPresentOrElse`, `or` instead.

**Reading:** [null and Optional → Working without Unwrapping](#05-null-optional/sec-2-h2) · [null and Optional → Anti-Patterns](#05-null-optional/sec-2-h3) · [null and Optional → Replacements for null Operators](#05-null-optional/sec-3)

### Check

Uncomment the `STAGE 2` block in `CalcChecks` and run `main`: every line prints `OK`, `FAIL` (with the expected and the actual value) or `TODO`.

The block alone is not enough: it does not check `"2 3"`, `"2 + 3)"`, `variables` and `Abs`. Call them in `CalcDemo` and compare with the tables above.

## Stage 3: Functional Interfaces and Events

### 3.1. Functions — a Function Registry

A `Map<String, DoubleUnaryOperator>` with `sqrt`, `abs`, `sin`, `cos`, `ln` via **method references** (`Math::sqrt`, ...). The natural logarithm in Java is `Math::log`.

The registry must be a **mutable** `Map`: `Map.of(...)` is immutable, and `register` would fail with `UnsupportedOperationException`. Copy it into a `new HashMap<>(Map.of(...))`.

| Method | What it does | Requirements |
| --- | --- | --- |
| `DoubleUnaryOperator get(String name)` | returns the function by name | unknown → `EvalException` (see 2.2) |
| `void register(String name, DoubleUnaryOperator f)` | adds (or replaces) a function: after `register("twice", v -> 2 * v)` the expression `twice(3)` gives `6` | |
| `void compose(String newName, String first, String second)` | registers under `newName` the function "first `first`, then `second`": `compose("sqrtabs", "abs", "sqrt")` → `sqrtabs(-16) = 4` | `first.andThen(second)` |

`compose` takes both functions through `get`, so an unknown name → `EvalException`. The order matters: `f.andThen(g)` runs `f` first, while `f.compose(g)` runs `g` first.

There is no standard functional interface for three `double`s, so the `clamp(x, lo, hi)` function needs your own. `clamp` limits `x` to the range from `lo` to `hi`: `clamp(15, 0, 10)` → `10.0`, `clamp(-5, 0, 10)` → `0.0`, `clamp(7, 0, 10)` → `7.0`.

```java
@FunctionalInterface
interface DoubleTriOperator { double apply(double a, double b, double c); }
```

Put the interface in the `eval` package, create `clamp` as a lambda in `CalcDemo` and print the three examples. `clamp` does **not** work inside expressions: a `Call` has only one argument. Do not change the parser or the registry for it.

**Reading:** [Functional Interfaces and Lambdas → Method References](#05-functional-interfaces/sec-3-h1) · [Functional Interfaces and Lambdas → Function Composition](#05-functional-interfaces/sec-2) · [Functional Interfaces and Lambdas → Functional Interfaces](#05-functional-interfaces/sec-0)

### 3.2. Standard Functional Interfaces

Use each at least once in `CalcDemo`:

| Interface | Variable | What it does | Example |
| --- | --- | --- | --- |
| `Supplier<Env>` | `defaults` | creates an `Env` with the default variables `pi` and `e` | `defaults.get().lookup("pi")` → `Optional[3.141592653589793]` |
| `Predicate<Expr>` | `isConstant` | whether the expression has no variables (`Env.variables`) | `2 + 2` → `true`, `x + 2` → `false` |
| `Function<Expr, String>` | `printer` | a reference to `Printer.print` | `2*(x+3)` → `2 * (x + 3)` |
| `BiFunction<Expr, Env, Double>` | `evaluator` | a reference to `Evaluator.eval` | `2 * pi` with `defaults` → `6.283185307179586` |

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
* `int listenerCount()` — how many listeners are subscribed right now;
* listeners live in a `CopyOnWriteArrayList`;
* an exception from one listener does **not** stop delivery to the others;
* `close()` unsubscribes all evaluation listeners. Calling it again does nothing.

How to build `evaluate`:

1. Remember `System.nanoTime()`, then parse and evaluate the string in a `try`. The duration is `Duration.ofNanos(...)`.
2. `catch (ParseException | EvalException ex)`: notify `onError` and do `throw ex;`. There is no need to wrap the exception.
3. Call `onEvaluated` **after** this `try`, not inside it: the `try` should contain only what can really end in an evaluation error.

To keep listeners from affecting each other, **every** listener call (both `onEvaluated` and `onError`) has its own `try/catch (RuntimeException)` inside the loop. If the `try` surrounds the whole loop, the first exception stops the delivery. Print the caught exception to stderr: a line about `broken listener` during `STAGE 3` is normal.

> **Note:** `evaluate` returns the **unrounded** result and passes the same value to the listeners. The `precision` property (3.4) does not affect it.

**Reading:** [Events](#05-events/sec-0) · [Events → Thread Safety and Dispatch Behavior](#05-events/sec-2) · [Events → Memory Leaks](#05-events/sec-3)

### 3.4. The precision Property

`Calculator.setPrecision(int precision)` sets the number of decimal places in results and notifies listeners via `PropertyChangeSupport`: `addPropertyChangeListener`, a `"precision"` event with the old and new value.

* `Calculator` only stores the number. It is applied by whoever prints the result: `new ResultFormatter(calc.getPrecision())` (4.3).
* The initial value is `3`; a negative one → `IllegalArgumentException`.
* The order in `setPrecision`: remember the old value, change the field, call `firePropertyChange("precision", old, precision)`.
* If the new value equals the old one, there is no event: `PropertyChangeSupport` checks this itself.
* This is a separate list of listeners: `listenerCount()` does not count them.

**Reading:** [Events → PropertyChangeSupport](#05-events/sec-4)

### Tests

Write these in `LanguageTest`:

| Test | What to check |
| --- | --- |
| `unsubscribe()` | inside `try (var h = calc.subscribe(l)) { ... }` `listenerCount()` is 1, after the block it is 0, and the next evaluation does not reach `l`. `AutoCloseable.close()` declares `throws Exception`, so the test method must declare it too |
| `failingListener()` | the first listener throws — the second one still receives the event, and `evaluate` returns the result. The same for `onError`: what comes out is the `EvalException`, not the listener's exception |
| `precisionEvent()` | after a change from `3` to `5` the listener receives one event: `getOldValue()` is `3`, `getNewValue()` is `5`. A second `setPrecision(5)` produces no new event |

## Stage 4: Resources, Formatting, Javadoc

### 4.1. HistoryLog — AutoCloseable

A calculation log: `void write(String input, double result)` appends one line with the time, the expression and the result to the file.

* `HistoryLog(Path file)` opens a `BufferedWriter` in append mode.
* Append mode is `StandardOpenOption.CREATE` and `APPEND`: the file is created if it does not exist, and the old lines are kept.
* Line format: `2025-03-01 12:00:05 | 2 + 2 = 4` (`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")`, numbers in `Locale.ROOT`). Whole numbers have no `.0`: `4`, not `4.0`; fractional ones — `0.25`. `formatMachine` from step 4.3 fits here.
* `close()` is idempotent; writing after close → `IllegalStateException`.
* Lines reach the file through a buffer, so the file may be empty until `close()`.

> **Note:** if you write to the log from a listener, `write` throws the checked `IOException`, which `onEvaluated` does not declare. Catch it in the lambda and wrap it in an `UncheckedIOException`.

**A Cleaner as a safety net.** If a `HistoryLog` becomes unreachable without `close()`, the cleaning action prints `HistoryLog was not closed!` to stderr. How to build it:

* `private static final Cleaner CLEANER = Cleaner.create();` — one for the whole class;
* the state is a `private static final class State implements Runnable` with a `volatile boolean closed` field. Its `run()` prints the warning if `closed` is `false`;
* the constructor registers the action: `cleanable = CLEANER.register(this, state)`;
* `close()` first sets `state.closed = true`, then calls `cleanable.clean()` and closes the file. In the wrong order the warning appears even after a normal `close()`: `clean()` itself runs the action.

> **Trap:** the action must not reference the `HistoryLog` itself. A lambda that reads a field of the log, or a **non-static** nested class, holds a reference to it, so the object never becomes unreachable and the warning never appears.

The cleaning action does **not** close the file: it must not touch other Java objects (see the lecture). It only warns about the mistake.

How to check it in `CalcDemo`: create a log in a **separate** method without `close()`, and after that method returns call `System.gc()` and `Thread.sleep(200)`. The warning should appear in stderr. `System.gc()` is only a request to the JVM, so repeat it a few times if needed.

**Reading:** [Resource Management → Implementing AutoCloseable](#05-resource-management/sec-2) · [Resource Management → Cleaner: a Safety Net for a Forgotten close](#05-resource-management/sec-3)

### 4.2. Suppressed Exceptions

The point of this step is to see what happens when both the code in `try` and `close()` fail. All the code for this step goes in `LanguageTest`.

1. Write a test resource `FailingResource implements AutoCloseable` whose `close()` throws `IllegalStateException("close failed")`. The `try` body in the tests throws `IllegalArgumentException("body failed")`.
2. A `tryWithResources()` test: the primary exception comes from the body, the `close()` exception is in `getSuppressed()`.
3. A method `static void runManually(AutoCloseable r) throws Exception`: the same **without** try-with-resources, using `try/catch/finally` and `addSuppressed`. A `manualEquivalent()` test checks that the result is the same.

Both tests expect the same result:

| Expression | Value |
| --- | --- |
| type and message of the caught exception | `IllegalArgumentException`, `body failed` |
| `getSuppressed().length` | `1` |
| `getSuppressed()[0]` | `IllegalStateException`, `close failed` |

> **Trap:** a plain `finally { r.close(); }` loses the primary exception: `close failed` comes out, and nobody learns about `body failed`. So remember the primary exception in `catch`, and in `finally` catch the exception from `close()` and attach it with `addSuppressed`. If the body finished without an error, the `close()` exception must come out as usual.

In `CalcDemo` print the total running time in a `finally` block: that way it appears even if the program fails with an exception.

**Reading:** [Resource Management → How the Compiler Expands try-with-resources](#05-resource-management/sec-1-h0) · [Exceptions → Useful Throwable Methods](#05-exceptions/sec-7)

### 4.3. ResultFormatter

`new ResultFormatter(int precision)` formats results for people and for machines; `precision` is the maximum number of decimal places.

| Call (`precision` = 3) | Via | Result |
| --- | --- | --- |
| `format(1234567.891, en-US)` | `NumberFormat.getInstance(locale)` | `1,234,567.891` |
| `format(1234567.891, de-DE)` | the same | `1.234.567,891` |
| `format(1234567.891, uk-UA)` | the same | `1 234 567,891` |
| `formatMachine(1234567.891)` | `Locale.ROOT`, no grouping | `1234567.891` |
| `formatMachine(4.0)` | the same | `4` |
| `withApostrophes(1234567.891)` | `DecimalFormat("#,##0.00")` with `'` as the grouping separator | `1'234'567.89` |
| `scientific(1234567.891)` | `DecimalFormat("0.###E0")` | `1.235E6` |
| `percent(0.12, en-US)` | `getPercentInstance(locale)` | `12%` |

* `precision` affects only `format` and `formatMachine` — via `setMaximumFractionDigits(precision)`. In the other methods the pattern sets the number of digits.
* `percent` multiplies by 100 itself: pass `0.12`, not `12`.
* The `'` separator is set not in the pattern but through `DecimalFormatSymbols`: `setGroupingSeparator`. Inside a pattern an apostrophe means "literal text".

> **Trap:** `new DecimalFormat("0.###E0")` without symbols takes the computer's locale. On a Ukrainian system you get `1,235Е6`: with a comma and even with a **Cyrillic** "Е". Always pass `DecimalFormatSymbols.getInstance(Locale.ROOT)` as the second argument.

A `ukrainianGroupingSeparator()` test in `LanguageTest`: the uk-UA grouping separator is **not** a regular space (code 32) but a non-breaking one (code 160). Check `DecimalFormatSymbols.getInstance(Locale.forLanguageTag("uk-UA")).getGroupingSeparator()`. That is why `assertEquals("1 234 567,891", ...)` with regular spaces fails although the strings look the same on the screen.

**Reading:** [Formatting Numbers: NumberFormat](#05-formatting/sec-2) · [Formatting → Custom Patterns: DecimalFormat](#05-formatting/sec-2-h0) · [Formatting → Modified Locale Symbols](#05-formatting/sec-2-h1)

### 4.4. Formattable

`Num implements Formattable`:

| Call | Result |
| --- | --- |
| `String.format("%s", num)` | `3.5` |
| `String.format("%#s", num)` (the ALTERNATE flag) | `Num[3.5]` |
| `String.format("[%-8s]", num)` | `[3.5     ]` |
| `String.format("[%8s]", num)` | `[     3.5]` |

Here `num` is `new Num(3.5)`. All the work is done by `formatTo(Formatter formatter, int flags, int width, int precision)`:

* the number's text is the same as in `Printer`: `3.5`, and `3` for whole numbers;
* check the flags bitwise: `(flags & FormattableFlags.ALTERNATE) != 0` — add `Num[...]`, `LEFT_JUSTIFY` — align to the left;
* `width` is `-1` if no width was given; otherwise pad the text with spaces to that width;
* you may ignore `precision`.

> **Trap:** do not format the object itself inside `formatTo` (`formatter.format("%s", this)`): that calls `formatTo` again, and you get a `StackOverflowError`. Format a ready `String`.

`toString()` does not change: `"" + num` still gives `Num[value=3.5]`.

**Reading:** [Formatting → Custom Types: the Formattable Interface](#05-formatting/sec-3)

### 4.5. Date and Time

In `CalcDemo` print one date, `LocalDateTime.of(2025, 3, 1, 12, 0, 5)`, in four ways:

| Formatter | uk-UA | en-US |
| --- | --- | --- |
| `ofLocalizedDateTime(FormatStyle.MEDIUM)` | `1 бер. 2025 р., 12:00:05` | `Mar 1, 2025, 12:00:05 PM` |
| `ofPattern("EEEE, d MMMM yyyy", locale)` | `субота, 1 березня 2025` | `Saturday, 1 March 2025` |

* For `ofLocalizedDateTime` set the locale with `withLocale(locale)`. Without it the computer's locale is used, and both lines come out the same.
* The first formatter's output may differ slightly between JDK versions, and there is a non-breaking space before `PM` and `р.`. So it is better not to compare such strings in tests.

**Reading:** [Formatting → Standard Formats](#05-formatting/sec-4-h0) · [Formatting → Custom Patterns](#05-formatting/sec-4-h1)

### 4.6. Javadoc

* All public types and methods: `@param`, `@return`, `@throws`, `{@code ...}`, `{@link Expr}`, `@see`, an example via `{@snippet : ...}`, the special characters `&lt;` and `&amp;`.
* Overridden methods — `{@inheritDoc}` plus one sentence on what your implementation does: `Num.formatTo`, `HistoryLog.close`, `Calculator.close`.
* A `package-info.java` for each of the seven packages: `pl.mini.calc`, `expr`, `eval`, `parse`, `events`, `io`, `format`. The file holds a Javadoc comment and, **after** it, the line `package ...;`.
* Generation: `./mvnw javadoc:javadoc` (the result is `target/reports/apidocs/index.html`) or `javadoc -Xdoclint:all -Xmaxwarns 1000 -d docs -sourcepath src/main/java -subpackages pl.mini.calc` — **without warnings**. Warnings from `CalcChecks` do not count.

Where the easily missed warnings come from:

| Warning | What to do |
| --- | --- |
| `no @param for left` in a record | a record's components are described with `@param` tags in the comment of the **record itself** |
| `no comment` on the line `public Bin {` | a compact constructor needs its own comment |
| `no comment` on `ADD("+", 1)` | every enum constant needs a comment |
| `use of default constructor` | the class has no explicit constructor: write one with a comment, and in classes with only static methods make it `private` |
| `no comment` on `private final int position` | exceptions are serializable, so even a private field of `ParseException` needs a comment |

You can and should add Javadoc to the given `ParseException`, `EvaluationEvent` and `EvaluationListener`; do not change their code.

* Bonus (JDK 23+): rewrite one class's documentation with `///` Markdown comments.

Commit (without the generated `docs/`), tag it `lab17` and push.

**Reading:** [Javadoc → Block Tags](#05-javadoc/sec-1) · [Javadoc → Inline Tags](#05-javadoc/sec-2) · [Javadoc → Inheriting Documentation](#05-javadoc/sec-5) · [Javadoc → Package and Module Documentation](#05-javadoc/sec-7) · [Javadoc → Generating Documentation](#05-javadoc/sec-8)
