export const lab14 = {
  id: "Lab14",
  title: "Лабораторна 14: Git зсередини, Maven і Gradle — багатомодульний конвертер одиниць",
  description: "Об'єкти Git (blob, tree, commit), HEAD, індекс, три режими reset, fast-forward і тристороннє злиття, reflog, віддалені гілки і .gitignore; багатомодульний Maven-проєкт з батьківським POM, областями залежностей, конфліктом транзитивних версій, профілями й плагінами; той самий проєкт на Gradle і запуск одного файлу без проєкту.",
  sections: [
    {
      title: "Перед початком",
      content: `
Лабораторна 01 навчила **користуватися** Git, а лабораторна 02 — **збирати** проєкт Maven. Тут ви заглянете під капот: які файли Git створює в \`.git\`, що насправді робить \`reset\`, звідки Maven бере версію бібліотеки, якої ви не оголошували, і як той самий проєкт описується в Gradle.

\`\`\`text
lab14/
├── git/
│   ├── stage1.sh           ← етап 1: будує git-lab і друкує результати
│   └── stage2.sh           ← етап 2
├── units-maven/            ← етап 3
│   ├── pom.xml             (батьківський, packaging=pom)
│   ├── units-core/
│   └── units-cli/
├── units-gradle/           ← етап 4
└── Units.java              ← етап 4, запуск одного файлу
\`\`\`

### Правила

* Етапи 1–2 — це **bash-скрипти** (на Windows — Git Bash). Кожен скрипт з нуля створює тимчасовий репозиторій \`git-lab\` поруч із собою, виконує всі кроки і друкує результати. Повторний запуск видаляє старий \`git-lab\`.
* На початку скриптів — \`set -euo pipefail\`.
* \`git-lab\`, \`target/\`, \`build/\`, \`.gradle/\` не комітьте.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`text
робочий каталог ──add──> індекс (.git/index) ──commit──> об'єкти (.git/objects) ← refs/heads/main ← HEAD
\`\`\`

| Поняття | Що це |
| --- | --- |
| **blob** | вміст файлу |
| **tree** | каталог: імена → blob/tree |
| **commit** | tree + батьки + автор + повідомлення |
| **гілка** | файл з хешем коміту |
| **HEAD** | посилання на гілку (або напряму на коміт — detached HEAD) |

Ідентифікатор кожного об'єкта — хеш його вмісту.

| Команда | Гілка | Індекс | Робочий каталог |
| --- | --- | --- | --- |
| \`reset --soft\` | ✔ | | |
| \`reset --mixed\` (за замовчуванням) | ✔ | ✔ | |
| \`reset --hard\` | ✔ | ✔ | ✔ |

\`\`\`xml
<dependency>
  <groupId>org.junit.jupiter</groupId>
  <artifactId>junit-jupiter</artifactId>
  <scope>test</scope>        <!-- compile | provided | runtime | test -->
</dependency>
\`\`\`

Транзитивні конфлікти Maven вирішує правилом **«найближчий перемагає»** (nearest wins), а не «найновіший». Gradle за замовчуванням обирає **найвищу** версію.
`
    },
    {
      title: "Етап 1: Об'єкти, гілки й HEAD",
      content: `
Усе нижче — кроки скрипта \`git/stage1.sh\`. Для читання об'єктів використовуйте \`git cat-file -t\`/\`-p\`, \`git rev-parse\`.

### 1.1. Об'єкт до коміту

1. \`git init git-lab\`, створіть \`a.txt\` з текстом \`hello\`.
2. **До** коміту обчисліть хеш: \`git hash-object a.txt\`.
3. Виконайте \`git add\` і перевірте, що файл \`.git/objects/<2 символи>/<решта>\` існує (\`test -f\`).

\`\`\`text
blob before commit: ce013625030ba8dba906f756967f9e9ca394464a
stored: .git/objects/ce/013625030ba8dba906f756967f9e9ca394464a
\`\`\`

**Матеріал:** [Git → Об'єкти](#02-git/sec-0-h0)

### 1.2. Ланцюжок commit → tree → blob

Зробіть коміт і надрукуйте три хеші, отримані **розбором** виводу \`git cat-file -p\` (не через \`rev-parse HEAD^{tree}\`):

\`\`\`text
commit 1a2b3c...
tree   4d5e6f...
blob   ce0136...  a.txt
\`\`\`

**Матеріал:** [Git → Об'єкти](#02-git/sec-0-h0)

### 1.3. Однаковий вміст

Створіть \`b.txt\` з тим самим вмістом \`hello\` і закомітьте. Надрукуйте кількість blob-об'єктів у сховищі:

\`\`\`bash
git cat-file --batch-all-objects --batch-check | grep -c blob
\`\`\`

Очікується \`blobs: 1\`.

**Матеріал:** [Git → Об'єкти](#02-git/sec-0-h0)

### 1.4. Гілка без git branch

Створіть гілку \`feature\` **лише** записом хешу HEAD у файл \`.git/refs/heads/feature\`. Надрукуйте \`git branch\` — у списку має бути \`feature\`.

**Матеріал:** [Git → Гілки](#02-git/sec-0-h1)

### 1.5. Порятунок detached-коміту

1. \`git switch --detach HEAD~1\`, створіть файл і зробіть коміт із повідомленням \`detached work\`.
2. Поверніться на \`main\`.
3. Знайдіть цей коміт через \`git reflog\` і створіть на ньому гілку \`rescued\`.
4. Надрукуйте \`git log --oneline -1 rescued\` — має бути \`detached work\`.

**Матеріал:** [Git → HEAD](#02-git/sec-0-h2)
`
    },
    {
      title: "Етап 2: Індекс, reset, merge, remote, .gitignore",
      content: `
Усе нижче — кроки скрипта \`git/stage2.sh\`.

### 2.1. Три стани файлу

Змініть \`a.txt\`, додайте до індексу, змініть ще раз. Надрукуйте по черзі \`git diff\`, \`git diff --staged\` і \`git ls-files -s a.txt\` із заголовками \`--- worktree vs index\`, \`--- index vs HEAD\`, \`--- index entry\`.

**Матеріал:** [Git → Індекс](#02-git/sec-0-h3)

### 2.2. Таблиця режимів reset

Зробіть три коміти \`c1\`, \`c2\`, \`c3\`, у кожному змінюючи \`a.txt\`. Напишіть функцію \`show_reset <режим>\`, яка:

1. повертається до \`c3\` (\`git reset --hard\`);
2. виконує \`git reset <режим> HEAD~2\`;
3. друкує рядок таблиці.

\`\`\`text
mode     HEAD  staged  modified
--soft   c1    a.txt   -
--mixed  c1    -       a.txt
--hard   c1    -       -
\`\`\`

* \`HEAD\` — \`git log -1 --format=%s\`.
* \`staged\` — \`git diff --cached --name-only\`.
* \`modified\` — \`git diff --name-only\`.

Після \`--hard\` поверніть \`c3\` через \`git reflog\` і надрукуйте \`restored: c3\`.

**Матеріал:** [Git → Reset](#02-git/sec-0-h4)

### 2.3. Злиття

Побудуйте історію з трьома видами злиття:

| Гілка | Як зливати | Результат |
| --- | --- | --- |
| \`ff\` (1 коміт) | \`git merge ff\` | fast-forward, без коміту злиття |
| \`noff\` (1 коміт) | \`git merge --no-ff noff\` | коміт злиття з двома батьками |
| \`conflict\` | змініть **той самий рядок** \`a.txt\`, що й у \`main\` | конфлікт |

Конфлікт розв'яжіть **у скрипті**: запишіть у \`a.txt\` об'єднаний рядок, \`git add\`, \`git commit --no-edit\`.

Наприкінці надрукуйте:

* \`git log --graph --oneline\`;
* \`merges: 2\` — через \`git rev-list --merges --count main\`;
* \`parents: 2\` — кількість рядків \`parent\` у \`git cat-file -p HEAD\`.

**Матеріал:** [Git → Merge](#02-git/sec-0-h5)

### 2.4. Віддалений репозиторій

1. \`git init --bare server.git\` поруч, додайте як \`origin\`, \`git push -u origin main\`.
2. Склонуйте в \`git-lab-2\`, зробіть там коміт і запуште.
3. У першому репозиторії виконайте \`git fetch\` і надрукуйте \`behind: 1\` — через \`git rev-list --count main..origin/main\`.
4. \`git pull\` — і знову \`behind: 0\`.

**Матеріал:** [Git → Віддалені репозиторії](#02-git/sec-0-h6)

### 2.5. .gitignore

1. Напишіть \`.gitignore\`: ігнорувати \`target/\`, \`*.class\`, \`*.log\`, але **не** \`keep.log\`.
2. Створіть \`target/x.txt\`, \`A.class\`, \`debug.log\`, \`keep.log\` і надрукуйте \`git check-ignore -v\` для кожного (\`|| true\` — для неігнорованого).
3. Закомітьте \`secret.properties\`, потім додайте його в \`.gitignore\` і приберіть з індексу через \`git rm --cached\`.
4. Перевірте й надрукуйте:

| Перевірка | Очікується |
| --- | --- |
| \`git ls-files secret.properties\` | порожньо |
| файл на диску | є |
| \`git log --oneline -- secret.properties\` | коміт, де його додали (файл лишився в історії) |

**Матеріал:** [Git → .gitignore](#02-git/sec-0-h7)
`
    },
    {
      title: "Етап 3: Багатомодульний Maven-проєкт",
      content: `
Проєкт \`units-maven\` — конвертер одиниць довжини, маси й температури.

### 3.1. Структура

**Батьківський \`pom.xml\`**

* \`packaging=pom\`, \`<modules>\`;
* \`<properties>\`: \`maven.compiler.release=21\`, \`project.build.sourceEncoding=UTF-8\`, \`junit.version\`;
* \`<dependencyManagement>\` з версією JUnit;
* \`<pluginManagement>\` з версією \`maven-surefire-plugin\`.

**\`units-core\`** — бібліотека

* \`enum Unit { METER, KILOMETER, MILE, ..., CELSIUS, FAHRENHEIT, KELVIN }\` з категорією;
* \`double Converter.convert(double value, Unit from, Unit to)\` переводить значення з одиниці \`from\` в одиницю \`to\` тієї самої категорії: \`convert(5, KILOMETER, MILE)\` → \`3.107…\`, \`convert(100, CELSIUS, FAHRENHEIT)\` → \`212.0\`; різні категорії (метри в кельвіни) → \`IllegalArgumentException\`;
* власний \`ConverterTest\` (scope \`test\`) — щонайменше 6 параметризованих випадків.

**\`units-cli\`** — консольна програма

* залежить від \`units-core\` через \`\${project.version}\`;
* \`5 km mi\` → \`5 km = 3.107 mi\`;
* збирається у виконуваний JAR (\`maven-jar-plugin\` з \`Main-Class\` + \`maven-shade-plugin\` або \`maven-dependency-plugin\`).

Перевірка: \`./mvnw clean install\` у корені збирає обидва модулі.

**Матеріал:** [Maven і Gradle → Багатомодульні проєкти](#02-build-tools/sec-3) · [Maven і Gradle → Super POM і батьківський POM](#02-build-tools/sec-2-h2) · [Maven і Gradle → Координати](#02-build-tools/sec-1-h0)

### 3.2. Конфлікт версій

1. Додайте до \`units-core\` \`org.apache.commons:commons-text:1.10.0\` — вона транзитивно тягне \`commons-lang3\`.
2. У \`units-cli\` використайте \`StringUtils.capitalize\` з \`commons-lang3\` для назв одиниць у виводі.
3. Зафіксуйте версію \`commons-lang3\` **3.17.0** для всіх модулів через \`<dependencyManagement>\` батьківського POM — без прямої залежності з версією в \`units-cli\`.
4. Перевірте: \`./mvnw dependency:tree -pl units-cli -Dverbose\` показує \`commons-lang3:3.17.0\`.

**Матеріал:** [Maven і Gradle → Транзитивні залежності та конфлікти версій](#02-build-tools/sec-1-h3) · [Maven і Gradle → Корисні команди та діагностика](#02-build-tools/sec-4)

### 3.3. Області залежностей

| Залежність | Модуль | Scope | Що з нею зробити |
| --- | --- | --- | --- |
| \`org.jetbrains:annotations\` | \`units-core\` | \`provided\` | позначте параметри \`Converter.convert\` анотацією \`@NotNull\` |
| \`com.h2database:h2\` | \`units-cli\` | \`runtime\` | у коді **не** імпортуйте, лише завантажуйте за іменем |

Додайте до \`units-cli\` прапорець \`--diag\`: програма перевіряє класи через \`Class.forName\` і друкує, чи є вони у фінальному JAR.

\`\`\`text
$ java -jar units-cli/target/units-cli-1.0.jar --diag
org.h2.Driver: yes
org.jetbrains.annotations.NotNull: no
org.apache.commons.text.WordUtils: yes
\`\`\`

**Матеріал:** [Maven і Gradle → Залежності та їхні області дії](#02-build-tools/sec-1-h2)

### 3.4. Плагін у фазі життєвого циклу

У батьківському POM підключіть \`maven-enforcer-plugin\` з правилом \`requireJavaVersion\` (\`[21,)\`), прив'язавши ціль \`enforce\` до фази \`validate\`. Перевірте: \`./mvnw validate\` друкує виконання \`enforcer\`.

**Матеріал:** [Maven і Gradle → Maven: життєвий цикл, фази й цілі](#02-build-tools/sec-2) · [Maven і Gradle → Плагіни та цілі](#02-build-tools/sec-2-h0)

### 3.5. Профілі

| Профіль | Активація | Що вмикає |
| --- | --- | --- |
| \`fast\` | вручну, \`-Pfast\` | властивість \`skipTests=true\` |
| \`ci\` | **автоматично**, коли задано змінну середовища \`CI\` | \`-Werror\` для компілятора |

Перевірка: \`./mvnw help:active-profiles\` з і без \`CI=true\`.

**Матеріал:** [Maven і Gradle → Профілі — умовна конфігурація](#02-build-tools/sec-2-h1)
`
    },
    {
      title: "Етап 4: Gradle і запуск одного файлу",
      content: `
### 4.1. Той самий проєкт на Gradle

Перенесіть проєкт у \`units-gradle\` з Kotlin DSL:

* \`settings.gradle.kts\` з \`include("units-core", "units-cli")\`;
* плагіни \`java-library\` (core) і \`application\` (cli);
* \`toolchain\` на Java 21.

**Матеріал:** [Maven і Gradle → Gradle](#02-build-tools/sec-5)

### 4.2. api чи implementation

У \`units-core\`:

* \`commons-text\` — як \`implementation\` (потрібна лише всередині);
* \`commons-lang3\` — як \`api\`;
* новий метод \`Converter.split(String input)\` → \`org.apache.commons.lang3.tuple.Pair<Double, Unit>\`: \`"5km"\` → \`(5.0, KILOMETER)\`.

У \`units-cli\` додайте короткий формат аргументів через \`split\`: \`./gradlew :units-cli:run --args="5km mi"\` → \`5 km = 3.107 mi\`.

**Матеріал:** [Maven і Gradle → Gradle](#02-build-tools/sec-5) · [Maven і Gradle → Залежності та їхні області дії](#02-build-tools/sec-1-h2)

### 4.3. Власні задачі

* \`printVersion\` — друкує версію проєкту.
* \`release\` — залежить від \`build\` і \`printVersion\` (\`dependsOn\`).

Перевірка: \`./gradlew release --dry-run\` показує порядок задач.

**Матеріал:** [Maven і Gradle → Задачі та граф залежностей](#02-build-tools/sec-5-h0)

### 4.4. Конфлікт версій у Gradle

1. Увімкніть у \`units-cli\` \`configurations.all { resolutionStrategy.failOnVersionConflict() }\` і переконайтеся, що збирання падає.
2. Розв'яжіть конфлікт так само, як у Maven: \`constraints { implementation("org.apache.commons:commons-lang3:3.17.0") }\`.
3. \`./gradlew :units-cli:dependencies --configuration runtimeClasspath\` має показати \`3.17.0\`.

**Матеріал:** [Maven і Gradle → Gradle](#02-build-tools/sec-5) · [Maven і Gradle → Транзитивні залежності та конфлікти версій](#02-build-tools/sec-1-h3)

### 4.5. Units.java — один файл без проєкту

Напишіть \`Units.java\` — автономну версію конвертера в **одному** файлі:

\`\`\`bash
java Units.java 100 C F          # 100 C = 212.000 F
\`\`\`

На Linux/macOS додайте shebang \`#!/usr/bin/env -S java --source 21\`, збережіть копію без розширення як \`Units\`, зробіть виконуваною і запустіть \`./Units 100 C F\`.

Закомітьте \`git/\`, \`units-maven\`, \`units-gradle\`, \`Units.java\` і позначте тегом \`lab14\`.

**Матеріал:** [Maven і Gradle → Запуск одного файлу без проєкту](#02-build-tools/sec-6)
`
    }
  ]
};
