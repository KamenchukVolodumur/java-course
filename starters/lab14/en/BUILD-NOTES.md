# Lab 14 — Maven and Gradle

## Stage 3: Maven

1. How Maven determines the module order (the reactor):
2. The `commons-lang3` version in `units-cli` (`dependency:tree -Dverbose`), the rule; what changes without the direct dependency:
3. Scopes:

| Scope | Compiling main | Compiling tests | Running tests | In a "fat" JAR |
| --- | --- | --- | --- | --- |
| `compile` | | | | |
| `provided` | | | | |
| `runtime` | | | | |
| `test` | | | | |

4. Super POM: `sourceDirectory`, `outputDirectory`, the plugin of the `test` phase; the phases of `verify` and their goals for `jar`:
5. The `fast` and `ci` profiles (`help:active-profiles` with and without `CI=true`):

## Stage 4: Gradle

2. `api` vs `implementation` for `units-cli`:
3. The graph of `./gradlew release --dry-run`:
4. The `commons-lang3` version in Gradle and why it may differ from Maven's:
