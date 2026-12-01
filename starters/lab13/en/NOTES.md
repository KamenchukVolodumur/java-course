# Lab 13 — answers

## Stage 1: compilation and bytecode

- The instructions of `sum`, the `i` prefix:
- Concatenation in `greet` (`invokedynamic`, `makeConcatWithConstants`):
- `major version` for JDK 21 and for `--release 17`; running on a JRE 17:
- Why `java Hello.java` creates no `.class` files:

## Stage 2: the JIT

| Mode | Round 1 | Round 2 | Round 5 | Round 15 |
| --- | --- | --- | --- | --- |
| normal | | | | |
| `-Xint` | | | | |
| `-XX:+PrintCompilation` | | | | |

- Why the first round is slower:
- How many times slower `-Xint` is in round 15:
- The `Bench::work` lines, compilation levels, `%`:

## Stage 4: the pipeline

- Why the errors appear on the screen and not in `sort`:
- The exit code of the pipeline:
