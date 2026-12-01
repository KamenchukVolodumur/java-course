# Lab 14 — Maven і Gradle

## Етап 3: Maven

1. Як Maven визначає порядок модулів (реактор):
2. Версія `commons-lang3` в `units-cli` (`dependency:tree -Dverbose`), правило; що зміниться без прямої залежності:
3. Області видимості:

| Scope | Компіляція main | Компіляція тестів | Запуск тестів | У «товстому» JAR |
| --- | --- | --- | --- | --- |
| `compile` | | | | |
| `provided` | | | | |
| `runtime` | | | | |
| `test` | | | | |

4. Super POM: `sourceDirectory`, `outputDirectory`, плагін фази `test`; фази `verify` і їхні цілі для `jar`:
5. Профілі `fast` і `ci` (`help:active-profiles` з `CI=true` і без):

## Етап 4: Gradle

2. `api` vs `implementation` для `units-cli`:
3. Граф `./gradlew release --dry-run`:
4. Версія `commons-lang3` у Gradle і чому вона може відрізнятися від Maven:
