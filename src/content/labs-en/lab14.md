---
title: Lab 14: Git Inside Out, Maven and Gradle — a Multi-Module Unit Converter
description: Git objects (blob, tree, commit), HEAD, the index, the three reset modes, fast-forward and three-way merges, reflog, remote branches and .gitignore; a multi-module Maven project with a parent POM, dependency scopes, a transitive version conflict, profiles and plugins; the same project in Gradle and running a single file without a project.
---

## Before You Start

Lab 01 taught you to **use** Git, and Lab 02 to **build** a Maven project. Here you look under the hood: which files Git creates in `.git`, what `reset` really does, where Maven gets the version of a library you never declared, and how the same project is described in Gradle.

```text
lab14/
├── git/
│   ├── stage1.sh           ← stage 1: builds git-lab and prints the results
│   └── stage2.sh           ← stage 2
├── units-maven/            ← stage 3
│   ├── pom.xml             (the parent, packaging=pom)
│   ├── units-core/
│   └── units-cli/
├── units-gradle/           ← stage 4
└── Units.java              ← stage 4, a single-file launch
```

### Rules

* Stages 1–2 are **bash scripts** (on Windows, Git Bash). Each script creates a throwaway `git-lab` repository next to itself from scratch, runs all the steps and prints the results. Running it again deletes the old `git-lab`.
* Start the scripts with `set -euo pipefail`.
* Do not commit `git-lab`, `target/`, `build/`, `.gradle/`.

## A Quick Theory Recap

```text
working tree ──add──> index (.git/index) ──commit──> objects (.git/objects) ← refs/heads/main ← HEAD
```

| Term | What it is |
| --- | --- |
| **blob** | the contents of a file |
| **tree** | a directory: names → blob/tree |
| **commit** | a tree + parents + author + message |
| **branch** | a file holding a commit hash |
| **HEAD** | a reference to a branch (or directly to a commit — detached HEAD) |

The identifier of every object is the hash of its contents.

| Command | Branch | Index | Working tree |
| --- | --- | --- | --- |
| `reset --soft` | ✔ | | |
| `reset --mixed` (default) | ✔ | ✔ | |
| `reset --hard` | ✔ | ✔ | ✔ |

```xml
<dependency>
  <groupId>org.junit.jupiter</groupId>
  <artifactId>junit-jupiter</artifactId>
  <scope>test</scope>        <!-- compile | provided | runtime | test -->
</dependency>
```

Maven resolves transitive conflicts with the **"nearest wins"** rule, not "newest wins". Gradle picks the **highest** version by default.

## Stage 1: Objects, Branches and HEAD

Everything below is a step of the `git/stage1.sh` script. Read objects with `git cat-file -t`/`-p` and `git rev-parse`.

### 1.1. An Object Before the Commit

1. `git init git-lab`, create `a.txt` containing `hello`.
2. **Before** committing, compute the hash: `git hash-object a.txt`.
3. Run `git add` and check that the file `.git/objects/<2 chars>/<the rest>` exists (`test -f`).

```text
blob before commit: ce013625030ba8dba906f756967f9e9ca394464a
stored: .git/objects/ce/013625030ba8dba906f756967f9e9ca394464a
```

**Reading:** [Git → Objects](#02-git/sec-0-h0)

### 1.2. The commit → tree → blob Chain

Commit and print the three hashes, obtained by **parsing** the `git cat-file -p` output (not via `rev-parse HEAD^{tree}`):

```text
commit 1a2b3c...
tree   4d5e6f...
blob   ce0136...  a.txt
```

**Reading:** [Git → Objects](#02-git/sec-0-h0)

### 1.3. Identical Contents

Create `b.txt` with the same contents `hello` and commit it. Print the number of blob objects in the store:

```bash
git cat-file --batch-all-objects --batch-check | grep -c blob
```

Expected: `blobs: 1`.

**Reading:** [Git → Objects](#02-git/sec-0-h0)

### 1.4. A Branch Without git branch

Create the `feature` branch **only** by writing the HEAD hash into the file `.git/refs/heads/feature`. Print `git branch` — `feature` must be in the list.

**Reading:** [Git → Branches](#02-git/sec-0-h1)

### 1.5. Rescuing a Detached Commit

1. `git switch --detach HEAD~1`, create a file and commit it with the message `detached work`.
2. Go back to `main`.
3. Find that commit with `git reflog` and create the `rescued` branch on it.
4. Print `git log --oneline -1 rescued` — it must show `detached work`.

**Reading:** [Git → HEAD](#02-git/sec-0-h2)

## Stage 2: Index, reset, merge, remote, .gitignore

Everything below is a step of the `git/stage2.sh` script.

### 2.1. The Three States of a File

Change `a.txt`, add it to the index, change it again. Print `git diff`, `git diff --staged` and `git ls-files -s a.txt` in turn with the headers `--- worktree vs index`, `--- index vs HEAD`, `--- index entry`.

**Reading:** [Git → The Index](#02-git/sec-0-h3)

### 2.2. The reset Modes Table

Make three commits `c1`, `c2`, `c3`, changing `a.txt` in each. Write a `show_reset <mode>` function that:

1. goes back to `c3` (`git reset --hard`);
2. runs `git reset <mode> HEAD~2`;
3. prints a table row.

```text
mode     HEAD  staged  modified
--soft   c1    a.txt   -
--mixed  c1    -       a.txt
--hard   c1    -       -
```

* `HEAD` — `git log -1 --format=%s`.
* `staged` — `git diff --cached --name-only`.
* `modified` — `git diff --name-only`.

After `--hard`, bring `c3` back via `git reflog` and print `restored: c3`.

**Reading:** [Git → Reset](#02-git/sec-0-h4)

### 2.3. Merging

Build a history with three kinds of merge:

| Branch | How to merge | Result |
| --- | --- | --- |
| `ff` (1 commit) | `git merge ff` | fast-forward, no merge commit |
| `noff` (1 commit) | `git merge --no-ff noff` | a merge commit with two parents |
| `conflict` | change **the same line** of `a.txt` as in `main` | a conflict |

Resolve the conflict **in the script**: write the combined line into `a.txt`, `git add`, `git commit --no-edit`.

At the end print:

* `git log --graph --oneline`;
* `merges: 2` — via `git rev-list --merges --count main`;
* `parents: 2` — the number of `parent` lines in `git cat-file -p HEAD`.

**Reading:** [Git → Merge](#02-git/sec-0-h5)

### 2.4. A Remote Repository

1. `git init --bare server.git` next to it, add it as `origin`, `git push -u origin main`.
2. Clone it into `git-lab-2`, commit there and push.
3. In the first repository run `git fetch` and print `behind: 1` — via `git rev-list --count main..origin/main`.
4. `git pull` — and `behind: 0` again.

**Reading:** [Git → Remote Repositories](#02-git/sec-0-h6)

### 2.5. .gitignore

1. Write a `.gitignore`: ignore `target/`, `*.class`, `*.log`, but **not** `keep.log`.
2. Create `target/x.txt`, `A.class`, `debug.log`, `keep.log` and print `git check-ignore -v` for each (`|| true` for the one that is not ignored).
3. Commit `secret.properties`, then add it to `.gitignore` and remove it from the index with `git rm --cached`.
4. Check and print:

| Check | Expected |
| --- | --- |
| `git ls-files secret.properties` | empty |
| the file on disk | present |
| `git log --oneline -- secret.properties` | the commit that added it (the file stayed in history) |

**Reading:** [Git → .gitignore](#02-git/sec-0-h7)

## Stage 3: A Multi-Module Maven Project

The `units-maven` project is a converter of length, mass and temperature units.

### 3.1. Structure

**The parent `pom.xml`**

* `packaging=pom`, `<modules>`;
* `<properties>`: `maven.compiler.release=21`, `project.build.sourceEncoding=UTF-8`, `junit.version`;
* `<dependencyManagement>` with the JUnit version;
* `<pluginManagement>` with the `maven-surefire-plugin` version.

**`units-core`** — a library

* `enum Unit { METER, KILOMETER, MILE, ..., CELSIUS, FAHRENHEIT, KELVIN }` with a category;
* `double Converter.convert(double value, Unit from, Unit to)` converts a value from unit `from` to unit `to` of the same category: `convert(5, KILOMETER, MILE)` → `3.107…`, `convert(100, CELSIUS, FAHRENHEIT)` → `212.0`; different categories (metres to kelvins) → `IllegalArgumentException`;
* your own `ConverterTest` (`test` scope) — at least 6 parameterized cases.

**`units-cli`** — a console program

* depends on `units-core` via `${project.version}`;
* `5 km mi` → `5 km = 3.107 mi`;
* is built into an executable JAR (`maven-jar-plugin` with `Main-Class` + `maven-shade-plugin` or `maven-dependency-plugin`).

Check: `./mvnw clean install` in the root builds both modules.

**Reading:** [Maven and Gradle → Multi-Module Projects](#02-build-tools/sec-3) · [Maven and Gradle → The Super POM and Parent POMs](#02-build-tools/sec-2-h2) · [Maven and Gradle → Coordinates](#02-build-tools/sec-1-h0)

### 3.2. A Version Conflict

1. Add `org.apache.commons:commons-text:1.10.0` to `units-core` — it pulls `commons-lang3` transitively.
2. In `units-cli` use `StringUtils.capitalize` from `commons-lang3` for the unit names in the output.
3. Pin `commons-lang3` to **3.17.0** for all modules via the parent POM's `<dependencyManagement>` — without a direct versioned dependency in `units-cli`.
4. Check: `./mvnw dependency:tree -pl units-cli -Dverbose` shows `commons-lang3:3.17.0`.

**Reading:** [Maven and Gradle → Transitive Dependencies and Version Conflicts](#02-build-tools/sec-1-h3) · [Maven and Gradle → Useful Commands and Diagnostics](#02-build-tools/sec-4)

### 3.3. Dependency Scopes

| Dependency | Module | Scope | What to do with it |
| --- | --- | --- | --- |
| `org.jetbrains:annotations` | `units-core` | `provided` | mark the parameters of `Converter.convert` with `@NotNull` |
| `com.h2database:h2` | `units-cli` | `runtime` | do **not** import it in code, only load it by name |

Add a `--diag` flag to `units-cli`: the program checks classes with `Class.forName` and prints whether they are in the final JAR.

```text
$ java -jar units-cli/target/units-cli-1.0.jar --diag
org.h2.Driver: yes
org.jetbrains.annotations.NotNull: no
org.apache.commons.text.WordUtils: yes
```

**Reading:** [Maven and Gradle → Dependencies and Their Scopes](#02-build-tools/sec-1-h2)

### 3.4. A Plugin in a Lifecycle Phase

In the parent POM add `maven-enforcer-plugin` with the `requireJavaVersion` rule (`[21,)`), binding the `enforce` goal to the `validate` phase. Check: `./mvnw validate` prints the `enforcer` execution.

**Reading:** [Maven and Gradle → Maven: Lifecycle, Phases and Goals](#02-build-tools/sec-2) · [Maven and Gradle → Plugins and Goals](#02-build-tools/sec-2-h0)

### 3.5. Profiles

| Profile | Activation | What it enables |
| --- | --- | --- |
| `fast` | manually, `-Pfast` | the `skipTests=true` property |
| `ci` | **automatically** when the `CI` environment variable is set | `-Werror` for the compiler |

Check: `./mvnw help:active-profiles` with and without `CI=true`.

**Reading:** [Maven and Gradle → Profiles — Conditional Configuration](#02-build-tools/sec-2-h1)

## Stage 4: Gradle and a Single-File Launch

### 4.1. The Same Project in Gradle

Move the project into `units-gradle` with the Kotlin DSL:

* `settings.gradle.kts` with `include("units-core", "units-cli")`;
* the `java-library` (core) and `application` (cli) plugins;
* a `toolchain` for Java 21.

**Reading:** [Maven and Gradle → Gradle](#02-build-tools/sec-5)

### 4.2. api or implementation

In `units-core`:

* `commons-text` — as `implementation` (only needed inside);
* `commons-lang3` — as `api`;
* a new method `Converter.split(String input)` → `org.apache.commons.lang3.tuple.Pair<Double, Unit>`: `"5km"` → `(5.0, KILOMETER)`.

In `units-cli` add a short argument format through `split`: `./gradlew :units-cli:run --args="5km mi"` → `5 km = 3.107 mi`.

**Reading:** [Maven and Gradle → Gradle](#02-build-tools/sec-5) · [Maven and Gradle → Dependencies and Their Scopes](#02-build-tools/sec-1-h2)

### 4.3. Custom Tasks

* `printVersion` — prints the project version.
* `release` — depends on `build` and `printVersion` (`dependsOn`).

Check: `./gradlew release --dry-run` shows the task order.

**Reading:** [Maven and Gradle → Tasks and the Dependency Graph](#02-build-tools/sec-5-h0)

### 4.4. A Version Conflict in Gradle

1. Enable `configurations.all { resolutionStrategy.failOnVersionConflict() }` in `units-cli` and make sure the build fails.
2. Resolve the conflict the same way as in Maven: `constraints { implementation("org.apache.commons:commons-lang3:3.17.0") }`.
3. `./gradlew :units-cli:dependencies --configuration runtimeClasspath` must show `3.17.0`.

**Reading:** [Maven and Gradle → Gradle](#02-build-tools/sec-5) · [Maven and Gradle → Transitive Dependencies and Version Conflicts](#02-build-tools/sec-1-h3)

### 4.5. Units.java — One File, No Project

Write `Units.java` — a standalone version of the converter in **a single** file:

```bash
java Units.java 100 C F          # 100 C = 212.000 F
```

On Linux/macOS add the shebang `#!/usr/bin/env -S java --source 21`, save a copy without the extension as `Units`, make it executable and run `./Units 100 C F`.

Commit `git/`, `units-maven`, `units-gradle`, `Units.java` and tag it `lab14`.

**Reading:** [Maven and Gradle → Running a Single File without a Project](#02-build-tools/sec-6)
