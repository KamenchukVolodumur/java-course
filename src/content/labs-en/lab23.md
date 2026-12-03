---
title: Lab 23: Native Code — Image Processing with the FFM API
description: MemorySegment and arenas (confined, shared, auto, global), bounds and thread confinement, ValueLayout, byte order and bit reinterpretation, heap array segments; structs with alignment, unions, arrays of structs and pointers between them; calling C standard library functions, strings, callbacks (qsort), errno and critical calls; a custom C library with output parameters and a progress callback, an AutoCloseable wrapper, jextract and a comparison with JNI.
---

## Before You Start

You will write a small image processing library in which the pixels live in **native memory** and the heavy operations are performed by C code called through the Foreign Function & Memory API — without JNI and without a single line of C++ glue.

```text
lab23/
├── native/
│   ├── imgproc.h
│   └── imgproc.c              ← stage 4
└── src/main/java/pl/mini/img/
    ├── ImgDemo.java
    ├── memory/   Segments, Bits
    ├── layout/   Layouts, Image, Pixel
    ├── libc/     LibC
    └── native_/  ImgProc (a wrapper over imgproc)
```

### Rules

* JDK **22** or newer (the FFM API is final). Run with `--enable-native-access=ALL-UNNAMED` to avoid warnings.
* A C compiler: `gcc`/`clang` (Linux/macOS, MinGW on Windows) or `cl` from Visual Studio.
* No `sun.misc.Unsafe`. Every arena except `global` is closed.

## A Quick Theory Recap

```java
try (Arena arena = Arena.ofConfined()) {
    MemorySegment ints = arena.allocate(ValueLayout.JAVA_INT, 1_000);    // 1000 ints, zeroed
    ints.setAtIndex(ValueLayout.JAVA_INT, 0, 42);
}                                                                       // memory freed
```

```java
static final StructLayout PIXEL = MemoryLayout.structLayout(
        JAVA_BYTE.withName("r"), JAVA_BYTE.withName("g"), JAVA_BYTE.withName("b"), JAVA_BYTE.withName("a"));
static final VarHandle R = PIXEL.varHandle(PathElement.groupElement("r"));
```

```java
Linker linker = Linker.nativeLinker();
MethodHandle strlen = linker.downcallHandle(
        linker.defaultLookup().find("strlen").orElseThrow(),
        FunctionDescriptor.of(JAVA_LONG, ADDRESS));
long n = (long) strlen.invokeExact(arena.allocateFrom("Привіт"));
```

## Stage 1: Segments and Arenas

The `Segments` class is a series of experiments. Each prints its result; expected exceptions are caught and printed with their class name.

### 1.1. Allocation and Speed

Allocate 10 million `int`s in an `Arena.ofConfined()`, fill them with `i * 3`, compute the sum via `getAtIndex`. Print the time next to the same for an `int[]`.

**Reading:** [Native Memory → MemorySegment and Arenas](#11-foreign-memory/sec-1)

### 1.2. FFM Safeguards

| Experiment | Expected exception |
| --- | --- |
| reading index 10 million | `IndexOutOfBoundsException` |
| a kept segment after its arena is closed | `IllegalStateException` |
| reading a confined segment from another thread | `WrongThreadException` |
| the same with `Arena.ofShared()` | no exception |
| `Arena.global().close()` and `Arena.ofAuto().close()` | `UnsupportedOperationException` |

**Reading:** [Native Memory → A Safe Language and Native Memory](#11-foreign-memory/sec-0) · [Native Memory → MemorySegment and Arenas](#11-foreign-memory/sec-1)

### 1.3. Slices and Heap Segments

* `asSlice(offset, length)` — a "window" without copying: a change through the slice is visible in the original.
* `MemorySegment.ofArray(new int[]{...})` → copy into a native segment with `MemorySegment.copy` → back with `toArray(JAVA_INT)`.
* `heapSegment.isNative()` is `false`, `nativeSegment.isNative()` is `true`.

**Reading:** [Native Memory → Heap Array Segments](#11-foreign-memory/sec-5) · [Native Memory → "Pointer Arithmetic"](#11-foreign-memory/sec-2-h0)

### 1.4. Bits — Bits and Byte Order

| Method / experiment | Expected |
| --- | --- |
| `int floatBits(float f)`: write `JAVA_FLOAT`, read `JAVA_INT` | `floatBits(1.0f)` = `0x3F800000` = `Float.floatToRawIntBits(1.0f)` |
| `0x11223344` with `JAVA_INT.withOrder(BIG_ENDIAN)`, print the bytes | `11 22 33 44` |
| the same with `LITTLE_ENDIAN` | `44 33 22 11` |
| `ByteOrder.nativeOrder()` | print it |
| `getAtIndex(JAVA_INT, ...)` at offset 1 | an alignment exception |
| `get(JAVA_INT_UNALIGNED, 1)` | works |

**Reading:** [Native Memory → Reinterpreting Bits](#11-foreign-memory/sec-6) · [Native Memory → ValueLayout and Offsets](#11-foreign-memory/sec-2)

## Stage 2: Structs

Describe C structs in Java with `MemoryLayout`:

```c
typedef struct { uint8_t r, g, b, a; } Pixel;            // 4 bytes

typedef union {                                           // 4 bytes
    uint32_t rgba;
    Pixel    parts;
} Color;

typedef struct {
    int32_t  width;
    int32_t  height;
    uint8_t  channels;        // 3 or 4
    /* 7 bytes of padding */
    Pixel   *data;            // a pointer to width*height pixels
} Image;                      // 24 bytes on a 64-bit platform
```

### 2.1. Layouts

| Layout | Requirements / check |
| --- | --- |
| `Layouts.PIXEL` | a `structLayout` of four `JAVA_BYTE`s |
| `Layouts.COLOR` | a `unionLayout`; write `rgba = 0xFF102030` and print `parts.r`, `parts.a` |
| `Layouts.IMAGE` | an explicit `MemoryLayout.paddingLayout(7)`; `IMAGE.byteSize() == 24`, `IMAGE.byteOffset(groupElement("data")) == 16` |

A `missingPadding()` test: the same struct without padding → `IllegalArgumentException` when the layout is created.

**Reading:** [Native Memory → Structs](#11-foreign-memory/sec-3) · [Native Memory → Arrays of Structs](#11-foreign-memory/sec-3-h1)

### 2.2. Image

* `Image.allocate(Arena arena, int w, int h)` creates a `w × h` image in the native memory of `arena`: it writes `width`, `height`, `channels = 4`. It allocates the `Image` struct and, separately, a pixel array `sequenceLayout(w * h, PIXEL)`; the array pointer is written into the `data` field (`ADDRESS`).
* Access through `VarHandle`s with paths: `IMAGE.varHandle(groupElement("width"))`; pixel `(x, y)` — `PIXELS.varHandle(sequenceElement(), groupElement("r"))` with the index `y * w + x`.
* Read the `data` pointer back as a zero-length `MemorySegment` and extend it with `reinterpret(w * h * 4)` (or `ADDRESS.withTargetLayout(...)`).

**Reading:** [Native Memory → Arrays of Structs](#11-foreign-memory/sec-3-h1) · [Native Memory → Pointers between Structs](#11-foreign-memory/sec-4)

### 2.3. Pixel Operations

In pure Java over native memory:

| Method | What it does |
| --- | --- |
| `fill(Color)` | paints every pixel with one colour |
| `gradient()` | draws a horizontal gradient: `r` grows evenly from 0 at `x = 0` to 255 at `x = width - 1` |
| `grayscale()` | converts to shades of grey: `r = g = b = round(0.299 R + 0.587 G + 0.114 B)`, alpha unchanged |
| `invert()` | a negative: each of `r`, `g`, `b` becomes `255 - channel`, alpha unchanged |
| `writePpm(Path)` | writes the image to a PPM file: the header `"P6\n<w> <h>\n255\n"` and the RGB bytes (no alpha). Via `FileChannel.write(segment.asByteBuffer())`, without copying into a `byte[]` |

Open the result in an image viewer (or GIMP).

**Reading:** [Native Memory → ValueLayout and Offsets](#11-foreign-memory/sec-2) · [Native Memory → "Pointer Arithmetic"](#11-foreign-memory/sec-2-h0)

## Stage 3: C Standard Library Functions

A `LibC` class with `static final MethodHandle`s:

| Function | What it shows |
| --- | --- |
| `strlen(const char*)` | strings: `arena.allocateFrom(String)` (UTF-8, null-terminated); `strlen("Привіт")` = 12 — bytes, not characters |
| `toupper(int)` in a loop / `strcat` | reading the result with `segment.getString(0)` |
| `qsort(void*, size_t, size_t, int(*)(const void*, const void*))` | an **upcall**: a Java comparator (`linker.upcallStub`), sorting a native `int` array in descending order |
| `getpid()` / `_getpid()` (Windows) | OS-dependent symbol lookup |
| `fopen` of a missing file + `errno` | `Linker.Option.captureCallState("errno")`, reading `errno` and the error text via `strerror` |
| `abs(int)` | a normal call and one with `Linker.Option.critical(false)` |

### Requirements

* The `qsort` comparator catches **all** exceptions inside the upcall and returns `0`; an error counter is available via `LibC.callbackErrors()`.
* Describe `size_t` via `linker.canonicalLayouts().get("size_t")`, not by hand as `JAVA_LONG`.

**Reading:** [Native Functions → Overview](#11-foreign-functions/sec-0) · [Native Functions → Strings](#11-foreign-functions/sec-3) · [Native Functions → Callbacks](#11-foreign-functions/sec-6) · [Native Functions → Error Handling: errno](#11-foreign-functions/sec-8)

### CallBench

A program with `main`: 10 million `abs` calls with a normal and a critical descriptor, plus `Math.abs` for comparison:

```text
Math.abs:          5 ms
abs (normal):    210 ms
abs (critical):   60 ms
```

**Reading:** [Native Functions → Critical Calls](#11-foreign-functions/sec-9)

## Stage 4: A Custom C Library

### 4.1. imgproc.c

```c
// imgproc.h
typedef void (*progress_cb)(int percent);

int  blur(Image *img, int radius, progress_cb cb);   // box blur; returns 0 or an error code
void histogram(const Image *img, int32_t out[256]);  // an output parameter: the brightness histogram
int  brightest(const Image *img, int32_t *x, int32_t *y);   // two output parameters
const char *imgproc_version(void);
```

* `blur` calls `cb` every 10% of the rows; `radius < 1` → returns `-1`.
* Building the shared library:

| OS | Command |
| --- | --- |
| Linux | `gcc -O2 -shared -fPIC -o libimgproc.so imgproc.c` |
| macOS | `gcc -O2 -dynamiclib -o libimgproc.dylib imgproc.c` |
| Windows | `cl /O2 /LD imgproc.c` (with `__declspec(dllexport)`) |

**Reading:** [Native Functions → A Custom C Library](#11-foreign-functions/sec-1)

### 4.2. ImgProc — the Wrapper

`ImgProc implements AutoCloseable`:

* in the constructor — its own `Arena.ofShared()` and `SymbolLookup.libraryLookup(path, arena)`;
* `close()` closes the arena and unloads the library;
* no `MethodHandle` or `MemorySegment` "leaks" into the public API: methods take and return `Image`, `int[]`, `Point`.

| Method | What it does | Requirements |
| --- | --- | --- |
| `void blur(Image img, int radius, IntConsumer progress)` | blurs the image in place with the C `blur` function and passes the completion percentage to `progress` every 10% of the rows | the progress callback is an upcall in a **confined** arena for the duration of the call; an error code (`radius < 1`) → an exception |
| `int[] histogram(Image)` | returns the brightness histogram: element `i` is the number of pixels with brightness `i` (0..255) | the `int32_t[256]` is allocated in a temporary arena and copied into an `int[]` |
| `Point brightest(Image)` | returns the coordinates of the brightest pixel | two `int32_t*` output parameters |
| `String version()` | returns the library's version string from `imgproc_version()` | `getString(0)` with `reinterpret` |

**Reading:** [Native Functions → A Wrapper](#11-foreign-functions/sec-1-h1) · [Native Functions → Structs](#11-foreign-functions/sec-5) · [Native Functions → Native Resources](#11-foreign-functions/sec-7)

### 4.3. BlurBench

A program with `main`: a radius-5 `blur` of a 4000×3000 image — the Java implementation (over the same `MemorySegment`) versus C. It prints both times and the time of 1 million empty `imgproc_version` calls (the cost of the Java → C transition itself).

**Reading:** [Native Functions → Critical Calls](#11-foreign-functions/sec-9)

### 4.4. jextract and JNI (Bonus)

* Generate bindings with `jextract --output src/gen -t pl.mini.img.gen native/imgproc.h` and rewrite one `ImgProc` method with the generated code.
* Implement `imgproc_version` via JNI (a `native` method, `javac -h`, a C file with `JNIEXPORT`).

Commit (without the compiled `.so/.dll/.dylib`), tag it `lab23` and push.

**Reading:** [Native Functions → jextract](#11-foreign-functions/sec-10) · [Native Functions → JNI](#11-foreign-functions/sec-11)
