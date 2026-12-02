---
title: Lab 25: An Annotation Processor and JVM Diagnostics — a Builder Generator and Hunting Memory Leaks
description: An annotation processor on javax.annotation.processing — rounds, Elements and Types, code generation through Filer, error reporting through Messager, registration in META-INF/services and setup in Maven; JVM memory areas, the class lifecycle, comparing garbage collectors by their GC logs, MXBeans; strong, soft, weak and phantom references, typical memory leaks, jcmd, jstat, heap dumps and analysis in VisualVM/MAT, GraalVM Native Image.
---

## Before You Start

Two independent parts. In the first you will write a metaprogram that runs **inside the compiler** and generates Java code (like Lombok, MapStruct or Dagger, but honestly — without AST hacks). In the second you will look under the hood of the JVM: how the GC works, how to tune it and how to find a memory leak in a program that is "slowly dying".

```text
lab25/
├── pom.xml                      (parent)
├── builder-annotations/         @GenerateBuilder, @Required, @Immutable
├── builder-processor/           BuilderProcessor, ImmutableChecker
├── builder-demo/                annotated classes + Demo
└── jvm-lab/                     MemoryInfo, GcBench, ImageCache, LeakyServer, Refs
```

### Rules

* The processor does not use third-party libraries for code generation (JavaPoet only as a bonus, for comparison).
* The generated code must compile without warnings and be readable (indentation, imports).
* All GC measurements use the same `-Xmx` and the same workload. The measuring programs print the tables themselves.

## A Quick Theory Recap

```java
@SupportedAnnotationTypes("pl.mini.builder.GenerateBuilder")
public final class BuilderProcessor extends AbstractProcessor {
    @Override public SourceVersion getSupportedSourceVersion() { return SourceVersion.latestSupported(); }

    @Override
    public boolean process(Set<? extends TypeElement> annotations, RoundEnvironment env) {
        for (Element e : env.getElementsAnnotatedWith(GenerateBuilder.class)) {
            if (e.getKind() != ElementKind.CLASS && e.getKind() != ElementKind.RECORD) {
                processingEnv.getMessager().printMessage(Diagnostic.Kind.ERROR, "only classes and records", e);
                continue;
            }
            generate((TypeElement) e);           // processingEnv.getFiler().createSourceFile(...)
        }
        return true;
    }
}
```

```bash
java -Xmx256m -XX:+UseG1GC -Xlog:gc*:file=gc.log -jar app.jar
jcmd <pid> GC.heap_info          jcmd <pid> GC.class_histogram          jcmd <pid> GC.heap_dump heap.hprof
jstat -gcutil <pid> 1000
```

## Stage 1: A Builder Generator

### 1.1. Annotations (the builder-annotations module)

| Annotation | Target | Retention |
| --- | --- | --- |
| `@GenerateBuilder` | `TYPE` | `SOURCE` |
| `@Required` | fields / record components | `SOURCE` |

📖 **Reading:** [Annotations → @Retention — How Long It Is Kept](#08-annotations/sec-3-h0) · [Annotation Processors → Example: a Builder Generator](#13-annotation-processors/sec-2)

### 1.2. The Processor (the builder-processor module)

For

```java
@GenerateBuilder
public record Flight(@Required String number, @Required String from, @Required String to,
                     LocalDateTime departure, int seats, List<String> crew) { }
```

the processor generates `FlightBuilder` in the same package:

```java
public final class FlightBuilder {
    private String number; ... private List<String> crew;
    public FlightBuilder number(String number) { this.number = number; return this; }
    ...
    public Flight build() {
        if (number == null) throw new IllegalStateException("number is required");
        ...
        return new Flight(number, from, to, departure, seats, crew);
    }
    public static FlightBuilder from(Flight source) { ... }   // a copy for "changing"
}
```

Requirements:

* both **records** (components via `getRecordComponents()`) and **classes** (fields + a public constructor taking all fields in the same order);
* field types — `TypeMirror.toString()`, including generics (`java.util.List<java.lang.String>`);
* the package — `processingEnv.getElementUtils().getPackageOf(e)`.

📖 **Reading:** [Annotation Processors → How It Works](#13-annotation-processors/sec-1) · [Annotation Processors → Example: a Builder Generator](#13-annotation-processors/sec-2)

### 1.3. Compilation Errors

Each points at a concrete element via `Messager.printMessage(ERROR, "...", element)`:

| Situation | Message |
| --- | --- |
| `@Required` on a primitive field | `@Required makes no sense on primitive field 'seats'` |
| a class without a constructor taking all fields | a hint about which constructor is missing |
| a nested or `private` class with `@GenerateBuilder` | `@GenerateBuilder requires a top-level non-private type` |

📖 **Reading:** [Annotation Processors → How It Works](#13-annotation-processors/sec-1)

### 1.4. Registration and Use

1. `META-INF/services/javax.annotation.processing.Processor` in `builder-processor`.
2. In `builder-demo` — via `maven-compiler-plugin` → `<annotationProcessorPaths>`, not as a regular dependency.
3. The generated files are in `target/generated-sources/annotations`; make sure the IDE sees them.
4. `Demo` builds a `Flight` with `FlightBuilder` and changes a copy with `FlightBuilder.from(...)`.

📖 **Reading:** [Annotation Processors → Registration](#13-annotation-processors/sec-2-h0) · [Annotation Processors → Usage](#13-annotation-processors/sec-2-h1)

### 1.5. Processing Rounds

Add a test: a `@GenerateBuilder` class has a field whose type was itself generated in the first round (`FlightBuilder`). The processor does not fail and does not generate a file twice — `Filer` throws no `FilerException`.

📖 **Reading:** [Annotation Processors → How It Works](#13-annotation-processors/sec-1)

## Stage 2: An Immutability Check

`ImmutableChecker` is a second processor (or a second part of the first one) for `@Immutable`.

📖 **Reading:** [Annotation Processors → How It Works](#13-annotation-processors/sec-1) · [Classes → Immutable Classes](#04-classes/sec-8)

### Rules

| What | Violation | Level |
| --- | --- | --- |
| the class | not `final` (a record is `final` automatically) | error |
| fields | not `private final` | error |
| a field type | an array | error |
| a field type | a mutable class (`Date`, `StringBuilder`, a class without `@Immutable`) | error |
| a field type | `List`/`Set`/`Map` | a **warning** (`Kind.WARNING`): "the field may be mutable, use List.copyOf in the constructor" |

Allowed types: primitives, `String`, wrappers, `java.time.*`, enums, other `@Immutable` types.

* Violations point at the specific field.
* Check subtypes with `Types.isAssignable`/`isSameType` and `Elements.getTypeElement("java.util.Collection")`.

### Check

| Class | Compilation result |
| --- | --- |
| with `public int x;` | an error on the field `x` |
| with `Date created;` | an error on the field `created` |
| with `private final List<String> tags;` | compiles with a warning |
| a record with `String` and `LocalDate` | compiles with no messages |

The compiler message contains the file name, the line and your text.

## Stage 3: Memory and Garbage Collectors

### 3.1. MemoryInfo

Prints:

* `Runtime.maxMemory/totalMemory/freeMemory`;
* all pools from `ManagementFactory.getMemoryPoolMXBeans()` (Eden, Survivor, Old Gen, Metaspace, CodeCache) — the current and maximum size;
* the `GarbageCollectorMXBeans` — the collector names, the number of collections and the total time.

Run it with different GCs and compare the collector names.

📖 **Reading:** [JVM and Garbage Collection → JVM Memory Areas](#13-jvm-gc/sec-0) · [JVM and Garbage Collection → The Main Options](#13-jvm-gc/sec-2-h1)

### 3.2. Object Sizes

Estimate the memory (the difference in used heap before and after creation, with `System.gc()` and a pause) and print a table:

```text
structure                     MB     bytes/element
int[1_000_000]                3.8    4
Integer[1_000_000]            19.1   20
ArrayList<Integer> (1M)       19.5   20
```

Run it again with `-XX:-UseCompressedOops` and add a second column.

📖 **Reading:** [JVM and Garbage Collection → What an Object Looks Like in Memory](#13-jvm-gc/sec-0-h0)

### 3.3. The Class Lifecycle

A `Lazy` class with a static initializer that prints `Lazy initialized`. In `main`:

1. print `before`;
2. `Lazy.class.getName()` — the initializer has **not** run yet;
3. `Lazy.value()` — now it has.

Run with `-Xlog:class+load` and find the line loading `Lazy` between `before` and the first use.

📖 **Reading:** [JVM and Garbage Collection → The Class Lifecycle](#13-jvm-gc/sec-0-h1)

### 3.4. GcBench

A 30 s workload that:

* creates many short-lived objects (requests);
* keeps a "cache" of ~100 MB of long-lived ones, partially refreshing it.

`GcBench` counts the pauses itself: it subscribes to `GarbageCollectionNotificationInfo` (the `NotificationEmitter` of every `GarbageCollectorMXBean`) and at the end prints:

```text
gc=G1 pauses=142 max=18 ms total=1204 ms requests=8123456
```

A `gc-bench.sh` script runs `GcBench` with `-Xmx512m` and each of `-XX:+UseSerialGC`, `-XX:+UseParallelGC`, `-XX:+UseG1GC`, `-XX:+UseZGC`, and combines the four lines into a table. Two more runs: G1 with `-XX:MaxGCPauseMillis=50` and Parallel with `-Xmn64m`.

📖 **Reading:** [JVM and Garbage Collection → HotSpot Garbage Collectors](#13-jvm-gc/sec-2) · [JVM and Garbage Collection → Throughput vs Latency vs Memory](#13-jvm-gc/sec-2-h0) · [JVM and Garbage Collection → The Generational Hypothesis](#13-jvm-gc/sec-1-h0)

## Stage 4: References and Memory Leaks

### 4.1. Reference Types

| Class / mechanism | What to show |
| --- | --- |
| `ImageCache` on `SoftReference` (1 MB "images") | filling it beyond `-Xmx` — instead of an `OutOfMemoryError` the GC clears the soft references |
| `WeakHashMap<Object, Metadata>` | once the strong references to a key are gone, the entry disappears |
| `ReferenceQueue` + `PhantomReference` | a notification about a collected object and freeing the associated native resource |

A `valueReferencingKeyLeaks()` test: if `Metadata` holds a reference to its own key, the `WeakHashMap` entry does **not** disappear.

📖 **Reading:** [JVM and Garbage Collection → Reference Types and Memory Leaks](#13-jvm-gc/sec-3)

### 4.2. LeakyServer — Three Leaks

The given "server" handles requests. Add **three** classic leaks, each behind its own flag:

| Flag | Leak |
| --- | --- |
| `--leak-listeners` | a static `List<Listener>`: listeners subscribe but never unsubscribe |
| `--leak-cache` | an unbounded `HashMap` cache with a key whose `hashCode` changes after insertion |
| `--leak-threadlocal` | a `ThreadLocal` with a large buffer in a thread pool without `remove()` |

📖 **Reading:** [JVM and Garbage Collection → Typical Memory Leaks in Java](#13-jvm-gc/sec-3-h0)

### 4.3. Diagnostics

1. Run with `-Xmx128m -XX:+HeapDumpOnOutOfMemoryError`.
2. Watch `jstat -gcutil <pid> 1000` (Old Gen grows after every Full GC) and `jcmd <pid> GC.class_histogram`.
3. Take a dump with `jcmd <pid> GC.heap_dump leak.hprof`, open it in VisualVM or Eclipse MAT and find the **path to the GC root** for each leak.

📖 **Reading:** [JVM and Garbage Collection → Diagnostics](#13-jvm-gc/sec-4) · [JVM and Garbage Collection → How to Look for a Leak](#13-jvm-gc/sec-4-h0)

### 4.4. Fixes

* Fix all three leaks — the flags stay, but now enable the fixed behavior.
* A `noLeaks()` test: 50,000 requests with all three flags — the used heap after `System.gc()` does not exceed 20 MB.

📖 **Reading:** [JVM and Garbage Collection → Typical Memory Leaks in Java](#13-jvm-gc/sec-3-h0) · [JVM and Garbage Collection → Reference Types and Memory Leaks](#13-jvm-gc/sec-3)

### 4.5. GraalVM Native Image (Bonus)

* Build `MemoryInfo` or `builder-demo` with `native-image -jar ...`; compare the startup time and RSS with the JVM.
* Generate the reflection configuration with the `-agentlib:native-image-agent` agent.

Commit (without `*.hprof` files and GC logs — they are large), tag it `lab25` and push.

📖 **Reading:** [JVM and Garbage Collection → GraalVM and Native Image (AOT)](#13-jvm-gc/sec-5)
