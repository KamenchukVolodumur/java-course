---
title: Lab 25: An Annotation Processor and JVM Diagnostics — a Builder Generator and Hunting Memory Leaks
description: An annotation processor on javax.annotation.processing — rounds, Elements and Types, code generation through Filer, error reporting through Messager, registration in META-INF/services and setup in Maven; JVM memory areas, the class lifecycle, comparing garbage collectors by their GC logs, MXBeans; strong, soft, weak and phantom references, typical memory leaks, jcmd, jstat, heap dumps and analysis in VisualVM/MAT, GraalVM Native Image.
---

## Before You Start

> [!NOTE]
> **Lectures:** 13.1 "Annotation Processors", 13.2 "JVM and Garbage Collection" · **Time:** 3 h · **Points:** 10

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
* All GC measurements use the same `-Xmx` and the same workload. Tables and conclusions go into `NOTES.md`.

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

## Stage 1: A Builder Generator (3 pts)

### Annotations (the builder-annotations module)

* `@GenerateBuilder` — `@Target(TYPE)`, `@Retention(SOURCE)`: ❓ why is `SOURCE` enough for a processor and what does it mean for the size of class files?
* `@Required` — on fields / record components.

### The Processor (the builder-processor module)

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
    public static FlightBuilder from(Flight source) { ... }   // copying for a "modification"
}
```

* Support both **records** (components via `getRecordComponents()`) and **classes** (fields + a public constructor taking all fields in the same order).
* Take field types as a `TypeMirror` and print them with `toString()` — including generics (`java.util.List<java.lang.String>`). The package comes from `processingEnv.getElementUtils().getPackageOf(e)`.
* `@Required` on a primitive field is a **compile error** pointing at that field (`Messager.printMessage(ERROR, "...", fieldElement)`).
* A class without a suitable constructor is an error with a hint about which constructor is missing.
* A nested or `private` class with `@GenerateBuilder` is an error.

### Registration and Usage

* `META-INF/services/javax.annotation.processing.Processor` in `builder-processor`.
* In `builder-demo`, the processor is plugged in through `maven-compiler-plugin` → `<annotationProcessorPaths>` (not as a regular dependency). ❓ Why have processors on the classpath no longer run automatically since JDK 23, and what does `-proc:full` do?
* Find the generated files in `target/generated-sources/annotations` and make sure the IDE sees them.
* ❓ What are processing **rounds**? What happens if the generated `FlightBuilder` is itself annotated with `@GenerateBuilder`? Why can't a processor **modify** an existing class, and how does Lombok work then?

## Stage 2: An Immutability Check (2 pts)

`ImmutableChecker` is a second processor (or a second part of the first) for `@Immutable`:

* The class must be `final` (a record is automatically).
* All fields are `private final`.
* Field types: primitives, `String`, wrappers, `java.time.*`, other `@Immutable` types, enums; for `List`/`Set`/`Map` — a **warning** (`Kind.WARNING`) "the field may be mutable, use List.copyOf in the constructor".
* An array field is an error.
* Violations point to the specific field. Use `Types.isAssignable`/`isSameType` and `Elements.getTypeElement("java.util.Collection")` to check subtypes.

Check: a class with `public int x;` or `Date created;` does not compile; the compiler message contains the file name, the line and your text.

❓ Compare your approach with the ecosystem: Lombok (`@Builder`, `@Value`), Immutables, MapStruct, Dagger, AutoValue, Micronaut. Which of them are processors that generate new files and which modify the AST?

## Stage 3: Memory and Garbage Collectors (3 pts)

### MemoryInfo

* Prints `Runtime.maxMemory/totalMemory/freeMemory`, and via `ManagementFactory.getMemoryPoolMXBeans()` all pools (Eden, Survivor, Old Gen, Metaspace, CodeCache) with their current and maximum size.
* `GarbageCollectorMXBeans` — collector names, collection counts and total time. Run with different GCs and compare the names.
* ❓ Which JVM memory areas are shared by all threads and which are per thread? Where does each live: a local `int` variable, the object it refers to, a method's bytecode, a static field, a string literal?

### Object Size and the Class Lifecycle

* Estimate the memory of an `int[1_000_000]`, an `Integer[1_000_000]` (filled with distinct values) and an `ArrayList<Integer>` with a million elements: the difference in used heap before and after creation (with `System.gc()` and a pause). ❓ Explain the result in terms of the object header (mark word + class pointer), compressed oops and alignment.
* Run with `-Xlog:class+load` and show that a class is loaded only on first use, and its static initializer runs even later (on first active use). ❓ The stages: loading → linking (verification, preparation, resolution) → initialization.

### GcBench

* Workload: for 30 s it creates many short-lived objects (requests) and holds a "cache" of ~100 MB of long-lived ones, partially refreshing it.
* Run it with `-Xmx512m` and `-XX:+UseSerialGC`, `-XX:+UseParallelGC`, `-XX:+UseG1GC`, `-XX:+UseZGC`. Collect `-Xlog:gc:file=gc-<name>.log`.

| GC | Number of pauses | Max pause | Total pause time | Requests processed (throughput) |
| --- | --- | --- | --- | --- |

* ❓ Explain the results through the generational hypothesis, stop-the-world, and the "throughput — latency — memory" trade-off. What do `-XX:MaxGCPauseMillis=50` for G1 and `-Xmn` for Parallel change?

## Stage 4: References and Memory Leaks (2 pts)

### Reference Types

* `ImageCache` — a cache of 1 MB "images" on `SoftReference`s: fill it beyond `-Xmx` and show that instead of an `OutOfMemoryError` the GC clears the soft references.
* `WeakHashMap<Object, Metadata>` — metadata attached to objects: once the strong references to the key are gone, the entry disappears. ❓ Why must the value not reference the key?
* `ReferenceQueue` + `PhantomReference`: get notified that an object has been collected and release an associated native resource. Compare with `Cleaner` (Lab 17).

### LeakyServer — Find the Leak

The given "server" handles requests and gradually eats memory. Add **three** classic leaks to it (each enabled by a flag):

1. a static `List<Listener>` that listeners subscribe to but never unsubscribe from;
2. a `HashMap` cache without a size limit whose key's `hashCode` changes after insertion;
3. a `ThreadLocal` with a large buffer in a thread pool without `remove()`.

* Run it with `-Xmx128m -XX:+HeapDumpOnOutOfMemoryError`. Watch `jstat -gcutil <pid> 1000` (Old Gen grows after every Full GC) and `jcmd <pid> GC.class_histogram`.
* Take a dump with `jcmd <pid> GC.heap_dump leak.hprof`, open it in VisualVM or Eclipse MAT, and find the **dominator tree** and the **path to a GC root** for each leak. No screenshot needed — describe the reference chain in text.
* Fix all three leaks and show that the used-memory graph has become a "sawtooth".

### GraalVM Native Image (bonus, no points)

* Build `MemoryInfo` or `builder-demo` with `native-image -jar ...`. Compare the startup time and memory consumption (RSS) with the JVM. ❓ What stops working without reflection configuration and how does the `-agentlib:native-image-agent` agent help?

Commit (without `*.hprof` files and GC logs — they are large), tag it `lab25` and push.
