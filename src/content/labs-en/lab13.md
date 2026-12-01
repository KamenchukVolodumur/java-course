---
title: Lab 13: The Java Platform Inside Out — javac, Bytecode, JIT and a Console Shopping List
description: Compiling and running without an IDE (javac, java, single-file launch), reading bytecode with javap, watching the JIT compiler at work, standard input/output and redirection, and a console "shopping list" application built on String and ArrayList.
---

## Before You Start

> [!NOTE]
> **Lectures:** 01.1 "Introduction" · **Time:** 3 h · **Points:** 10

This lab is the hands-on continuation of the introductory lecture. You will see what happens between pressing ▶ in the IDE and text appearing in the console: what `javac` produces, what the JVM executes and how the JIT speeds up "hot" code. The second half is a complete console program using standard input and output.

```text
lab13/
├── NOTES.md                       ← answers to the questions of stages 1–2
├── Hello.java
├── Bench.java
└── src/pl/mini/shop/
    └── ShoppingList.java          ← main and a nested record Item
```

### Rules

* JDK **21** or newer. Stages 1–2 are done **in the terminal only**, without an IDE.
* Write the answers to questions marked ❓ into `NOTES.md` — they are graded together with the code.
* One commit after each stage.

> [!CAUTION]
> In stages 3–4 only `String`, `StringBuilder`, `ArrayList`, `Scanner`/`BufferedReader` and loops are allowed. No Stream API, no `Map` and no third-party libraries.

## A Quick Theory Recap

### From Source Code to Execution

```text
Hello.java --javac--> Hello.class (bytecode) --java--> JVM: interpreter → C1 → C2 (JIT) → machine code
```

* `javac -d out Hello.java` — compiles into the `out` directory.
* `java -cp out Hello arguments` — runs the class with `main`.
* `java Hello.java arguments` — compiles in memory and runs immediately (handy for scripts).
* `javap -c -p out/Hello.class` — disassembles the bytecode.

### Standard Streams

```java
Scanner in = new Scanner(System.in);         // stdin
System.out.println("result");                // stdout
System.err.println("error");                 // stderr — a separate stream
System.exit(1);                              // exit code for the shell
```

```bash
java Prog < input.txt > out.txt 2> err.txt   # redirect all three streams
java Prog < input.txt | sort                 # stdout goes into the pipe, stderr to the screen
```

### String and ArrayList

```java
String line = "  add  Milk 2 ";
String[] parts = line.strip().split("\\s+", 3);   // ["add", "Milk", "2"]
parts[0].equalsIgnoreCase("ADD");                 // true
List<Item> items = new ArrayList<>();
items.add(new Item("Milk", 2));
items.removeIf(i -> i.name().equalsIgnoreCase("milk"));
```

## Stage 1: Compilation and Bytecode (2 pts)

Create `Hello.java`:

```java
public class Hello {
    static int sum(int a, int b) { return a + b; }

    static String greet(String name, int n) { return "Hi, " + name + " #" + n; }

    public static void main(String[] args) {
        String who = args.length > 0 ? args[0] : "world";
        System.out.println(greet(who, sum(2, 3)));
    }
}
```

1. Compile it into the `out` directory and run it with and without an argument. Also run it as `java Hello.java Ann` — without an explicit `javac`.
2. Check which class-file version the compiler produced: `javap -v out/Hello.class | findstr major` (Windows) or `grep major` (Linux/macOS). Compile again with `--release 17` and compare.
3. Disassemble it with `javap -c -p out/Hello.class`.

❓ Answer in `NOTES.md`:

* Which bytecode instructions implement `sum`? What does the `i` prefix in `iload`/`iadd`/`ireturn` mean?
* How is the concatenation in `greet` compiled? Find `invokedynamic` and `makeConcatWithConstants` and explain in one sentence why this is better than a chain of `StringBuilder.append` calls.
* What is the `major version` for JDK 21 and for `--release 17`? What happens if a JDK 21 class file is run on a JRE 17?
* Why does `java Hello.java` not create any `.class` files on disk?

## Stage 2: The JIT in Action (2 pts)

Write `Bench.java` that measures the time of one "round" of work 15 times in a row:

```java
static long work() {
    long acc = 0;
    for (int i = 0; i < 20_000_000; i++) acc += (long) i * i % 7;
    return acc;
}
```

Each round prints its number, the result and the time in milliseconds (`System.nanoTime()`), for example `round 3: acc=60000006 time=21 ms`.

Run the program in three ways and put the times of rounds 1, 2, 5 and 15 into a table in `NOTES.md`:

| Mode | Command |
| --- | --- |
| normal | `java Bench.java` |
| interpreter only | `java -Xint Bench.java` |
| compilation log | `java -XX:+PrintCompilation Bench.java` |

❓ Explain:

* Why is the first round in normal mode slower than the following ones?
* How many times slower is `-Xint` than normal mode in round 15?
* Find the lines with `Bench::work` in the `-XX:+PrintCompilation` output. What do the compilation levels (the column with numbers 1–4) and the `%` sign (OSR) mean?

> [!TIP]
> Always print the `acc` result. If a result is not used anywhere, the JIT is allowed to drop the computation entirely — and the measurement becomes meaningless.

## Stage 3: The Shopping List — Commands (3 pts)

Create a `ShoppingList` class with a nested record `Item(String name, int quantity)` (in one file, so that `java ShoppingList.java` works). The `main` method reads commands from **stdin** line by line until `quit` arrives or the input ends.

| Command | Action | Output to stdout |
| --- | --- | --- |
| `add <name> [quantity]` | add an item (quantity defaults to 1); if the item already exists (case-insensitively), increase its quantity | `added Milk x2` |
| `remove <name>` | remove the item | `removed Milk` |
| `list` | all items in insertion order | `1. Milk x2` … |
| `total` | number of entries and sum of units | `items=2 units=5` |
| `quit` | finish | `bye` |

Requirements:

* Empty lines and lines with only spaces are ignored (`isBlank`). Extra spaces between words do not matter (`strip`, `split("\\s+")`).
* The command name is case-insensitive: `ADD`, `Add`, `add`.
* An item name is stored the way it was first typed, but compared case-insensitively.
* Errors (unknown command, non-numeric or non-positive quantity, removing a missing item) are printed to **stderr** as `error: <description>` and do not stop the program. Use `Integer.parseInt` and catch `NumberFormatException` for the quantity.
* Since `Item` is a record (immutable), "increase the quantity" means replacing the element: `items.set(i, new Item(...))`.

### Check

Contents of `input.txt`:

```text
add Milk 2
add bread
ADD milk 3

list
remove Butter
add Eggs zero
total
quit
```

```bash
java src/pl/mini/shop/ShoppingList.java < input.txt
```

Expected stdout:

```text
added Milk x2
added bread x1
added Milk x3
1. Milk x5
2. bread x1
items=2 units=6
bye
```

Expected stderr:

```text
error: no such item: Butter
error: bad quantity: zero
```

## Stage 4: Search, Sorting, Undo and Exit Codes (3 pts)

Add the commands:

| Command | Action | Output |
| --- | --- | --- |
| `find <prefix>` | items whose name starts with the prefix (case-insensitively) | like `list`, or `nothing found` |
| `sort` | sort the list by name case-insensitively | `sorted` |
| `undo` | undo the last successful `add` or `remove` | `undone: add Milk` |
| `export` | print the list in one line, comma-separated | `Milk(5), bread(1)` |

Requirements:

* `undo` keeps the history in an `ArrayList` of snapshots (copies of the list: `new ArrayList<>(items)`) — good enough for small lists. Repeated `undo` goes further back; with an empty history — `error: nothing to undo`.
* For `sort` use `items.sort(...)` with `Comparator.comparing(Item::name, String.CASE_INSENSITIVE_ORDER)`.
* Build `export` with a `StringBuilder` (or `String.join`), without a trailing comma.
* The program exits with code **0** if there were no errors and with code **2** if there was at least one (`System.exit`). Check the code: `echo $?` (bash) or `echo %ERRORLEVEL%` (cmd).
* If the program is started with the `--quiet` argument, the `added …`/`removed …` lines are not printed (the rest of the output is unchanged).

### Check

```bash
java src/pl/mini/shop/ShoppingList.java --quiet < input2.txt | sort      # input2.txt is yours, with all commands and at least one error
```

❓ In `NOTES.md` explain why the error messages appear on the screen and not in `sort`, and which exit code the whole pipeline returns (`ShoppingList`'s or `sort`'s).

Commit, tag it `lab13` and push.
