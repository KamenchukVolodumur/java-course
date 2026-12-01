---
title: Lab 14: Git Inside Out, Maven and Gradle — a Multi-Module Unit Converter
description: Git objects (blob, tree, commit), HEAD, the index, the three reset modes, fast-forward and three-way merges, reflog, remote branches and .gitignore; a multi-module Maven project with a parent POM, dependency scopes, a transitive version conflict, profiles and plugins; the same project in Gradle and running a single file without a project.
---

## Before You Start

> [!NOTE]
> **Lectures:** 02.1 "git", 02.2 "Maven and Gradle" · **Time:** 3 h · **Points:** 10

Lab 01 taught you to **use** Git, and Lab 02 to **build** a Maven project. Here you will look under the hood: which files Git creates in `.git`, what `reset` really does, where Maven gets the version of a library you never declared, and how the same project is described in Gradle.

```text
lab14/
├── GIT-NOTES.md            ← log of the experiments of stages 1–2
├── BUILD-NOTES.md          ← answers for stages 3–4
├── units-maven/            ← stage 3
│   ├── pom.xml             (parent, packaging=pom)
│   ├── units-core/
│   └── units-cli/
├── units-gradle/           ← stage 4
└── Units.java              ← stage 4, single-file launch
```

### Rules

* For every experiment in `GIT-NOTES.md`, write down the **command** and the **output fragment** that supports the answer. Screenshots are not accepted.
* Do stages 1–2 in a separate throwaway repository `git-lab`, not in the repository you submit.

## A Quick Theory Recap

```text
working tree ──add──> index (.git/index) ──commit──> objects (.git/objects) ← refs/heads/main ← HEAD
```

* **blob** — file contents; **tree** — a directory (names → blob/tree); **commit** — tree + parents + author + message. Every object's identifier is the hash of its contents.
* A **branch** is a file holding a commit hash. **HEAD** is a reference to a branch (or directly to a commit — detached HEAD).
* `reset --soft` moves only the branch; `--mixed` (the default) also the index; `--hard` also the working tree.

```xml
<dependency>
  <groupId>org.junit.jupiter</groupId>
  <artifactId>junit-jupiter</artifactId>
  <scope>test</scope>        <!-- compile | provided | runtime | test -->
</dependency>
```

Maven resolves transitive conflicts with the **nearest wins** rule, not "newest wins". Gradle picks the **highest** version by default.

## Stage 1: Objects, Branches and HEAD (2 pts)

1. `git init git-lab`, create `a.txt` with the text `hello` and compute its hash **before** committing: `git hash-object a.txt`. Add the file to the index and make sure a file with that name appeared in `.git/objects` (the first 2 characters are the directory).
2. Commit. Using `git cat-file -t` and `git cat-file -p`, walk the chain **commit → tree → blob** and write down all three hashes.
3. Create `b.txt` with the same contents `hello` and commit it. ❓ How many new blob objects appeared and why?
4. Look at `.git/HEAD` and `.git/refs/heads/main` with a text editor or `cat`. Create a branch `feature` **without** `git branch` — only by writing a hash into the file `.git/refs/heads/feature` — and make sure `git branch` sees it.
5. Enter the detached HEAD state (`git switch --detach HEAD~1`), make a commit, return to `main`. ❓ What happened to the commit? How do you find it and keep it in a branch?

## Stage 2: Index, reset, merge, remote, .gitignore (3 pts)

### The Index and reset

1. Change `a.txt`, add it to the index, change it again. Compare `git diff`, `git diff --staged`, `git ls-files -s`.
2. Make three commits `c1`, `c2`, `c3`. For each mode — `--soft`, `--mixed`, `--hard` — run `git reset <mode> HEAD~2` (returning to `c3` every time) and fill in the table:

| Mode | Where main points | What is in the index | What is in the working tree |
| --- | --- | --- | --- |
| `--soft` | | | |
| `--mixed` | | | |
| `--hard` | | | |

3. After `--hard`, bring the lost commits back with `git reflog` and `git reset --hard <hash>`.

### Merging

4. Create a branch `ff` with one commit and merge it into `main` — make sure it is a fast-forward. Repeat with `--no-ff` and compare `git log --graph --oneline`.
5. Create a conflict: change **the same line** of `a.txt` in two branches. Merge, resolve the conflict by hand, commit. ❓ How many parents does the merge commit have (`git cat-file -p HEAD`)? What is stored in `.git/MERGE_HEAD` during the conflict?

### A Remote Repository

6. Create a "server" `git init --bare server.git` next to it, add it as `origin`, push with `-u`. Clone it into a second directory, commit there and push. In the first repository run `git fetch` first, then `git status` and `git log --oneline --all`. ❓ How do `origin/main` and `main` differ at this moment and what will `git pull` do?

### .gitignore

7. Write a `.gitignore` that ignores `target/`, `*.class`, `*.log`, but does **not** ignore `keep.log`. Check `git check-ignore -v` for four files.
8. Commit a file `secret.properties` and then add it to `.gitignore`. ❓ Why does Git keep tracking its changes? Fix it with `git rm --cached` and explain why the file stays in the history.

## Stage 3: A Multi-Module Maven Project (3 pts)

The `units-maven` project is a converter of length, mass and temperature units.

### Structure

* **Parent `pom.xml`**: `packaging=pom`, `<modules>`, `<properties>` (`maven.compiler.release=21`, `project.build.sourceEncoding=UTF-8`, `junit.version`), `<dependencyManagement>` with the JUnit version and `<pluginManagement>` with the `maven-surefire-plugin` version.
* **`units-core`** — a library: `enum Unit { METER, KILOMETER, MILE, ..., CELSIUS, FAHRENHEIT, KELVIN }` with a category, and `Converter.convert(double value, Unit from, Unit to)`. Different categories → `IllegalArgumentException`. JUnit tests (`test` scope) — at least 6 parameterized cases.
* **`units-cli`** — depends on `units-core` **without a version** in the child module (`${project.version}`), prints `5 km = 3.107 mi` for the arguments `5 km mi`. It is packaged as an executable JAR (`maven-jar-plugin` with `Main-Class` + `maven-dependency-plugin` or `maven-shade-plugin`).

### Tasks

1. `./mvnw clean install` in the root builds both modules in the right order. ❓ How does Maven know the order (the reactor)?
2. Add the dependency `org.apache.commons:commons-text:1.10.0` to `units-core` (it pulls `commons-lang3` transitively), and add `org.apache.commons:commons-lang3:3.17.0` directly to `units-cli`. Run `./mvnw dependency:tree -pl units-cli -Dverbose`. ❓ Which `commons-lang3` version ends up in `units-cli` and by which rule? What changes if you remove the direct dependency?
3. Add `org.jetbrains:annotations` with `provided` scope and `com.h2database:h2` with `runtime`. ❓ For each of the four scopes (`compile`, `provided`, `runtime`, `test`) state whether it is available when compiling `main`, when compiling tests, when running tests, and whether it ends up in a "fat" JAR.
4. Run `./mvnw help:effective-pom -pl units-core` and find the values inherited from the Super POM: `sourceDirectory`, `outputDirectory` and the plugin bound to the `test` phase. ❓ Which phases does `./mvnw verify` execute and which plugin goals are bound to them by default for `jar` packaging?
5. Profiles: `fast` (enables `-DskipTests` via the `skipTests` property) and `ci`, which is **automatically** activated when the `CI` environment variable is set and enables `-Werror` for the compiler. Show `./mvnw help:active-profiles` with and without `CI=true`.

## Stage 4: Gradle and a Single-File Launch (2 pts)

1. Port the project to `units-gradle` with the Kotlin DSL: `settings.gradle.kts` with `include("units-core", "units-cli")`, the `java-library` and `application` plugins, a `toolchain` for Java 21.
2. In `units-core`, declare `commons-text` as `implementation` (it is used only internally) and `commons-lang3` as `api`: add a method `Converter.split(String input)` that returns `org.apache.commons.lang3.tuple.Pair<Double, Unit>`, so a type from that library appears in a public signature. ❓ What is the difference between `api` and `implementation` for the `units-cli` module?
3. Write your own task `printVersion` that prints the project version, and a task `release` that depends on `build` and `printVersion` (`dependsOn`). Show the graph: `./gradlew release --dry-run`.
4. Compare `./gradlew :units-cli:dependencies --configuration runtimeClasspath` with the Maven tree from stage 3. ❓ Which `commons-lang3` version did Gradle pick and why can it differ from Maven's?
5. Write `Units.java` — a standalone version of the converter in **one** file without a project, and run `java Units.java 100 C F`. On Linux/macOS add the shebang `#!/usr/bin/env -S java --source 21`, make the file executable and run it as `./Units 100 C F` (a file without an extension).

Commit `units-maven`, `units-gradle`, `Units.java`, both `NOTES` files and do **not** commit `target/`, `build/`, `.gradle/`. Tag `lab14`.
