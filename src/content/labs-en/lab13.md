---
title: Lab 13: The Java Platform Inside Out — javac, Bytecode, JIT and a Console Shopping List
description: Compiling and running without an IDE (javac, java, single-file launch), reading bytecode with javap, watching the JIT compiler at work, standard input/output and redirection, and a console "shopping list" application built on String and ArrayList.
---

## Before You Start

This lab is the hands-on continuation of the introductory lecture. You will see what happens between pressing ▶ in the IDE and text appearing in the console: what `javac` produces, what the JVM executes and how the JIT speeds up "hot" code. The second half is a complete console program using standard input and output.

```text
lab13/
├── Hello.java
├── ClassVersion.java              ← stage 1
├── CountOps.java                  ← stage 1
├── build.sh                       ← stage 1
├── Bench.java                     ← stage 2
├── bench.sh                       ← stage 2
├── run.sh                         ← stage 4
└── src/pl/mini/shop/
    └── ShoppingList.java          ← main and a nested record Item
```

### Rules

* JDK **21** or newer. Stages 1–2 are done **in the terminal only**, without an IDE.
* Write the `*.sh` scripts for bash (on Windows, Git Bash).
* Commit after every stage.

> [!CAUTION]
> In stages 3–4 only `String`, `StringBuilder`, `ArrayList`, `Scanner`/`BufferedReader` and loops are allowed. No Stream API, no `Map` and no third-party libraries.

## A Quick Theory Recap

### From Source Code to Execution

```text
Hello.java --javac--> Hello.class (bytecode) --java--> JVM: interpreter → C1 → C2 (JIT) → machine code
```

| Command | What it does |
| --- | --- |
| `javac -d out Hello.java` | compiles into the `out` directory |
| `java -cp out Hello arguments` | runs the class with `main` |
| `java Hello.java arguments` | compiles in memory and runs right away |
| `javap -c -p out/Hello.class` | disassembles the bytecode |

### Standard Streams

```java
Scanner in = new Scanner(System.in);         // stdin
System.out.println("result");                // stdout
System.err.println("error");                 // stderr — a separate stream
System.exit(1);                              // the exit code for the shell
```

```bash
java Prog < input.txt > out.txt 2> err.txt   # redirect all three streams
java Prog < input.txt | sort                 # stdout goes into the pipe, stderr to the screen
echo "${PIPESTATUS[0]}"                      # the exit code of the first command in the pipe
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

## Stage 1: Compilation and Bytecode

### 1.1. The First Run

Take `Hello.java`:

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

1. Compile it into the `out` directory and run it with the argument `Ann` and without arguments.
2. Run `java Hello.java Ann` — without an explicit `javac`.

📖 **Reading:** [The Java Platform → Hello World](#01-java-platform/sec-1) · [The Java Platform → How Java Code Is Executed: Bytecode and JIT](#01-java-platform/sec-0-h1)

### 1.2. ClassVersion — the Class File Version

Write `ClassVersion.java`: the program takes a file path and prints the class file version.

* Open the file with a `DataInputStream` and read `readInt()` (magic), `readUnsignedShort()` (minor), `readUnsignedShort()` (major).
* If the magic is not `0xCAFEBABE` — `error: not a class file` on stderr and exit code `1`.
* The Java version = `major - 44`.

| Command | Output |
| --- | --- |
| `java ClassVersion.java out/Hello.class` | `major=65 (Java 21)` |
| the same after `javac --release 17 -d out Hello.java` | `major=61 (Java 17)` |
| `java ClassVersion.java Hello.java` | `error: not a class file`, code `1` |

📖 **Reading:** [The Java Platform → How Java Code Is Executed: Bytecode and JIT](#01-java-platform/sec-0-h1) · [I/O Streams → Adapters: Binary Data](#07-io-streams/sec-5)

### 1.3. CountOps — Instruction Statistics

Write `CountOps.java`, which reads the `javap -c` output from **stdin** and counts how many times each instruction occurs.

* An instruction line looks like `   4: invokedynamic #7, 0`. The name is the first word after `N:`.
* Skip all other lines.
* Print `<instruction> <count>`, most frequent first; on equal counts — alphabetically.

```bash
javap -c -p out/Hello.class | java CountOps.java
```

The output must contain the lines `iadd 1` (the `sum` method) and `invokedynamic 1` (the concatenation in `greet`).

📖 **Reading:** [The Java Platform → Standard Input and Output](#01-java-platform/sec-2-h0) · [The Java Platform → How Java Code Is Executed: Bytecode and JIT](#01-java-platform/sec-0-h1)

### 1.4. build.sh

Put all the steps into a `build.sh` script:

1. delete and recreate `out/`;
2. compile `Hello.java` into `out/`;
3. run `Hello Ann`;
4. print the version with `ClassVersion`;
5. save `javap -c -p` into `out/Hello.bytecode.txt` and print the `CountOps` statistics for it.

The script must stop at the first error (`set -e`).

📖 **Reading:** [The Java Platform → Hello World](#01-java-platform/sec-1) · [Maven and Gradle → Running a Single File without a Project](#02-build-tools/sec-6)

## Stage 2: The JIT in Action

### 2.1. Bench

Write `Bench.java`, which measures the time of one "round" of work:

```java
static long work() {
    long acc = 0;
    for (int i = 0; i < 20_000_000; i++) acc += (long) i * i % 7;
    return acc;
}
```

* The number of rounds comes from the first argument, `15` by default.
* Every round prints its number, the result and the time (`System.nanoTime()`):

```text
round 3: acc=60000006 time=21 ms
```

* After all rounds — a summary line where `speedup` = the first round / the best one:

```text
summary: first=180 ms best=20 ms speedup=x9.0
```

> [!TIP]
> Always print the `acc` result. If the result is never used, the JIT is allowed to throw the computation away entirely — and the measurement becomes meaningless.

📖 **Reading:** [The Java Platform → How Java Code Is Executed: Bytecode and JIT](#01-java-platform/sec-0-h1)

### 2.2. bench.sh — Comparing the Modes

Write `bench.sh`, which runs `Bench` in three modes and prints only what matters:

| Mode | Command | What to print |
| --- | --- | --- |
| normal | `java Bench.java` | the `summary` line prefixed with `[jit]` |
| interpreter only | `java -Xint Bench.java 3` | the `summary` line prefixed with `[int]` |
| compilation log | `java -XX:+PrintCompilation Bench.java` | only the lines with `Bench::work`, saved into `jit.log`; on the screen — their count |

Expected shape (your numbers will differ):

```text
[jit] summary: first=180 ms best=20 ms speedup=x9.0
[int] summary: first=950 ms best=940 ms speedup=x1.0
jit.log: 6 lines with Bench::work
```

The `-Xint` mode does not speed up — make sure its `speedup` is close to `x1.0`.

📖 **Reading:** [The Java Platform → How Java Code Is Executed: Bytecode and JIT](#01-java-platform/sec-0-h1)

## Stage 3: The Shopping List — Commands

Create a `ShoppingList` class with a nested record `Item(String name, int quantity)` in a single file, so that `java ShoppingList.java` works. The `main` method reads commands from **stdin** line by line until `quit` arrives or the input ends.

### Commands

| Command | Action | Output on stdout |
| --- | --- | --- |
| `add <name> [quantity]` | add an item (quantity 1 by default); if the item already exists — increase its quantity | `added Milk x2` |
| `remove <name>` | remove an item | `removed Milk` |
| `list` | all items in insertion order | `1. Milk x2` … |
| `total` | the number of entries and the sum of units | `items=2 units=5` |
| `quit` | finish | `bye` |

📖 **Reading:** [The Java Platform → Standard Input and Output](#01-java-platform/sec-2-h0) · [The Java Platform → The ArrayList Type](#01-java-platform/sec-2-h2)

### Parsing the Input

* Empty lines and lines of only spaces are ignored (`isBlank`).
* Extra spaces between words do not matter (`strip`, `split("\\s+")`).
* The command name is case-insensitive: `ADD`, `Add`, `add`.
* An item name is stored as it was first entered but compared case-insensitively.

📖 **Reading:** [The Java Platform → The String Type](#01-java-platform/sec-2-h1) · [Strings → Main Methods](#03-strings/sec-4)

### Errors

* Printed to **stderr** in the format `error: <description>` and do not stop the program.
* Cases: an unknown command, a non-numeric or non-positive quantity, removing a missing item.
* Parse the quantity with `Integer.parseInt` and catch `NumberFormatException`.

> [!TIP]
> `Item` is a record, i.e. immutable. "Increase the quantity" means replacing the element: `items.set(i, new Item(...))`.

📖 **Reading:** [The Java Platform → Standard Input and Output](#01-java-platform/sec-2-h0) · [Primitive Types → Converting Between Strings and Numbers](#03-primitive-types/sec-5)

### Check

`input.txt`:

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

| stdout | stderr |
| --- | --- |
| `added Milk x2` | `error: no such item: Butter` |
| `added bread x1` | `error: bad quantity: zero` |
| `added Milk x3` | |
| `1. Milk x5` | |
| `2. bread x1` | |
| `items=2 units=6` | |
| `bye` | |

## Stage 4: Search, Sorting, Undo and Exit Codes

### 4.1. New Commands

| Command | Action | Output |
| --- | --- | --- |
| `find <prefix>` | items whose name starts with the prefix (case-insensitive) | like `list`, or `nothing found` |
| `sort` | sort the list by name, case-insensitively | `sorted` |
| `undo` | undo the last successful `add` or `remove` | `undone: add Milk` |
| `export` | print the list on one line, comma-separated | `Milk(5), bread(1)` |

Implementation hints:

* **undo** — keep the history as an `ArrayList` of snapshots (list copies: `new ArrayList<>(items)`). Repeated `undo` rolls back further and further; on an empty history — `error: nothing to undo`.
* **sort** — `items.sort(Comparator.comparing(Item::name, String.CASE_INSENSITIVE_ORDER))`.
* **export** — with a `StringBuilder` or `String.join`, no trailing comma.

📖 **Reading:** [The Java Platform → The ArrayList Type](#01-java-platform/sec-2-h2) · [Strings → Main Methods](#03-strings/sec-4)

### 4.2. Exit Code and --quiet

* Exit code **0** if there were no errors, and **2** if there was at least one (`System.exit`).
* With the `--quiet` argument the `added …`/`removed …` lines are not printed; the rest of the output is unchanged.

📖 **Reading:** [The Java Platform → Standard Input and Output](#01-java-platform/sec-2-h0)

### 4.3. run.sh — the Pipeline

Write your own `input2.txt` with all the commands and at least one error. Write `run.sh`, which:

1. runs `ShoppingList --quiet < input2.txt | sort`;
2. redirects the program's stderr into the `errors.log` file;
3. prints the exit code of `ShoppingList` itself (not `sort`) via `${PIPESTATUS[0]}`;
4. prints the number of lines in `errors.log`.

```text
... sorted stdout ...
ShoppingList exit code: 2
errors: 1
```

Commit, tag it `lab13` and push.

📖 **Reading:** [The Java Platform → Standard Input and Output](#01-java-platform/sec-2-h0) · [Processes and Pipes → Pipes](#10-processes-pipes/sec-0)
