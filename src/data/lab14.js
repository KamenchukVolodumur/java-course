export const lab14 = {
  id: "Lab14",
  title: "Лабораторна 14: Git зсередини, Maven і Gradle — багатомодульний конвертер одиниць",
  description: "Об'єкти Git (blob, tree, commit), HEAD, індекс, три режими reset, fast-forward і тристороннє злиття, reflog, віддалені гілки і .gitignore; багатомодульний Maven-проєкт з батьківським POM, областями залежностей, конфліктом транзитивних версій, профілями й плагінами; той самий проєкт на Gradle і запуск одного файлу без проєкту.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 02.1 «git», 02.2 «Maven і Gradle» · **Час:** 3 год · **Бали:** 10

Лабораторна 01 навчила **користуватися** Git, а лабораторна 02 — **збирати** проєкт Maven. Тут ви заглянете під капот: які файли Git створює в \`.git\`, що насправді робить \`reset\`, звідки Maven бере версію бібліотеки, якої ви не оголошували, і як той самий проєкт описується в Gradle.

\`\`\`text
lab14/
├── GIT-NOTES.md            ← журнал експериментів етапів 1–2
├── BUILD-NOTES.md          ← відповіді етапів 3–4
├── units-maven/            ← етап 3
│   ├── pom.xml             (батьківський, packaging=pom)
│   ├── units-core/
│   └── units-cli/
├── units-gradle/           ← етап 4
└── Units.java              ← етап 4, запуск одного файлу
\`\`\`

### Правила

* Для кожного експерименту в \`GIT-NOTES.md\` записуйте **команду** і **фрагмент виводу**, який підтверджує відповідь. Скріншоти не приймаються.
* Етапи 1–2 виконуйте в окремому тимчасовому репозиторії \`git-lab\`, а не в репозиторії зі здачею.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`text
робочий каталог ──add──> індекс (.git/index) ──commit──> об'єкти (.git/objects) ← refs/heads/main ← HEAD
\`\`\`

* **blob** — вміст файлу; **tree** — каталог (імена → blob/tree); **commit** — tree + батьки + автор + повідомлення. Ідентифікатор кожного об'єкта — хеш його вмісту.
* **Гілка** — файл з хешем коміту. **HEAD** — посилання на гілку (або напряму на коміт — detached HEAD).
* \`reset --soft\` рухає лише гілку; \`--mixed\` (за замовчуванням) ще й індекс; \`--hard\` — ще й робочий каталог.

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
      title: "Етап 1: Об'єкти, гілки й HEAD (2 б.)",
      content: `
1. \`git init git-lab\`, створіть \`a.txt\` з текстом \`hello\` і **до** коміту обчисліть його хеш: \`git hash-object a.txt\`. Додайте файл до індексу й переконайтеся, що в \`.git/objects\` з'явився файл з таким іменем (перші 2 символи — каталог).
2. Зробіть коміт. За допомогою \`git cat-file -t\` і \`git cat-file -p\` пройдіть ланцюжок **commit → tree → blob** і запишіть усі три хеші.
3. Створіть \`b.txt\` з тим самим вмістом \`hello\` і закомітьте. ❓ Скільки нових blob-об'єктів з'явилося і чому?
4. Перегляньте \`.git/HEAD\` і \`.git/refs/heads/main\` текстовим редактором або \`cat\`. Створіть гілку \`feature\` **без** \`git branch\` — лише записом хешу у файл \`.git/refs/heads/feature\` — і переконайтеся, що \`git branch\` її бачить.
5. Перейдіть у стан detached HEAD (\`git switch --detach HEAD~1\`), зробіть коміт, поверніться на \`main\`. ❓ Що сталося з комітом? Як його знайти і зберегти у гілці?
`
    },
    {
      title: "Етап 2: Індекс, reset, merge, remote, .gitignore (3 б.)",
      content: `
### Індекс і reset

1. Змініть \`a.txt\`, додайте до індексу, змініть ще раз. Порівняйте \`git diff\`, \`git diff --staged\`, \`git ls-files -s\`.
2. Зробіть три коміти \`c1\`, \`c2\`, \`c3\`. Для кожного режиму — \`--soft\`, \`--mixed\`, \`--hard\` — виконайте \`git reset <режим> HEAD~2\` (повертаючись щоразу до \`c3\`) і заповніть таблицю:

| Режим | Куди вказує main | Що в індексі | Що в робочому каталозі |
| --- | --- | --- | --- |
| \`--soft\` | | | |
| \`--mixed\` | | | |
| \`--hard\` | | | |

3. Після \`--hard\` поверніть втрачені коміти через \`git reflog\` і \`git reset --hard <хеш>\`.

### Злиття

4. Створіть гілку \`ff\` з одним комітом і злийте в \`main\` — переконайтеся, що це fast-forward. Повторіть з \`--no-ff\` і порівняйте \`git log --graph --oneline\`.
5. Створіть конфлікт: у двох гілках змініть **той самий рядок** \`a.txt\`. Злийте, розв'яжіть конфлікт вручну, закомітьте. ❓ Скільки батьків у коміту злиття (\`git cat-file -p HEAD\`)? Що зберігається в \`.git/MERGE_HEAD\` під час конфлікту?

### Віддалений репозиторій

6. Створіть «сервер» \`git init --bare server.git\` поруч, додайте його як \`origin\`, запуште з \`-u\`. Клонуйте у другий каталог, зробіть там коміт і запуште. У першому репозиторії виконайте спочатку \`git fetch\`, потім \`git status\` і \`git log --oneline --all\`. ❓ Чим відрізняються \`origin/main\` і \`main\` у цей момент і що зробить \`git pull\`?

### .gitignore

7. Напишіть \`.gitignore\`, який ігнорує \`target/\`, \`*.class\`, \`*.log\`, але **не** ігнорує \`keep.log\`. Перевірте \`git check-ignore -v\` для чотирьох файлів.
8. Закомітьте файл \`secret.properties\`, а потім додайте його до \`.gitignore\`. ❓ Чому Git продовжує відстежувати зміни? Виправте через \`git rm --cached\` і поясніть, чому файл залишився в історії.
`
    },
    {
      title: "Етап 3: Багатомодульний Maven-проєкт (3 б.)",
      content: `
Проєкт \`units-maven\` — конвертер одиниць довжини, маси й температури.

### Структура

* **Батьківський \`pom.xml\`**: \`packaging=pom\`, \`<modules>\`, \`<properties>\` (\`maven.compiler.release=21\`, \`project.build.sourceEncoding=UTF-8\`, \`junit.version\`), \`<dependencyManagement>\` з версією JUnit і \`<pluginManagement>\` з версією \`maven-surefire-plugin\`.
* **\`units-core\`** — бібліотека: \`enum Unit { METER, KILOMETER, MILE, ..., CELSIUS, FAHRENHEIT, KELVIN }\` з категорією, і \`Converter.convert(double value, Unit from, Unit to)\`. Різні категорії → \`IllegalArgumentException\`. JUnit-тести (\`test\` scope) — щонайменше 6 параметризованих випадків.
* **\`units-cli\`** — залежить від \`units-core\` **без вказання версії** в дочірньому модулі (\`\${project.version}\`), друкує \`5 km = 3.107 mi\` для аргументів \`5 km mi\`. Збирається у виконуваний JAR (\`maven-jar-plugin\` з \`Main-Class\` + \`maven-dependency-plugin\` або \`maven-shade-plugin\`).

### Завдання

1. \`./mvnw clean install\` у корені збирає обидва модулі в правильному порядку. ❓ Звідки Maven знає порядок (reactor)?
2. Додайте до \`units-core\` залежність \`org.apache.commons:commons-text:1.10.0\` (вона транзитивно тягне \`commons-lang3\`), а до \`units-cli\` — напряму \`org.apache.commons:commons-lang3:3.17.0\`. Запустіть \`./mvnw dependency:tree -pl units-cli -Dverbose\`. ❓ Яка версія \`commons-lang3\` потрапить у \`units-cli\` і за яким правилом? Що зміниться, якщо прибрати пряму залежність?
3. Додайте \`org.jetbrains:annotations\` з областю \`provided\` і \`com.h2database:h2\` з \`runtime\`. ❓ Для кожної з чотирьох областей (\`compile\`, \`provided\`, \`runtime\`, \`test\`) вкажіть, чи доступна вона при компіляції \`main\`, при компіляції тестів, при запуску тестів і чи потрапляє в «товстий» JAR.
4. Виконайте \`./mvnw help:effective-pom -pl units-core\` і знайдіть успадковані від Super POM значення \`sourceDirectory\`, \`outputDirectory\` і плагін, прив'язаний до фази \`test\`. ❓ Які фази виконаються командою \`./mvnw verify\` і які цілі плагінів до них прив'язані за замовчуванням для \`jar\`?
5. Профілі: \`fast\` (вмикає \`-DskipTests\` через властивість \`skipTests\`) і \`ci\`, який **автоматично** активується, коли задано змінну середовища \`CI\`, і вмикає \`-Werror\` для компілятора. Покажіть \`./mvnw help:active-profiles\` з і без \`CI=true\`.
`
    },
    {
      title: "Етап 4: Gradle і запуск одного файлу (2 б.)",
      content: `
1. Перенесіть проєкт у \`units-gradle\` з Kotlin DSL: \`settings.gradle.kts\` з \`include("units-core", "units-cli")\`, плагіни \`java-library\` і \`application\`, \`toolchain\` на Java 21.
2. У \`units-core\` оголосіть \`commons-text\` як \`implementation\` (вона потрібна лише всередині), а \`commons-lang3\` — як \`api\`: додайте метод \`Converter.split(String input)\`, що повертає \`org.apache.commons.lang3.tuple.Pair<Double, Unit>\`, тобто тип із цієї бібліотеки з'являється в публічній сигнатурі. ❓ Яка різниця між \`api\` і \`implementation\` для модуля \`units-cli\`?
3. Напишіть власну задачу \`printVersion\`, яка друкує версію проєкту, і задачу \`release\`, що залежить від \`build\` і \`printVersion\` (\`dependsOn\`). Покажіть граф: \`./gradlew release --dry-run\`.
4. Порівняйте \`./gradlew :units-cli:dependencies --configuration runtimeClasspath\` з деревом Maven з етапу 3. ❓ Яку версію \`commons-lang3\` обрав Gradle і чому вона може відрізнятися від Maven?
5. Напишіть \`Units.java\` — автономну версію конвертера в **одному** файлі без проєкту, і запустіть \`java Units.java 100 C F\`. На Linux/macOS додайте shebang \`#!/usr/bin/env -S java --source 21\`, зробіть файл виконуваним і запустіть як \`./Units 100 C F\` (файл без розширення).

Закомітьте \`units-maven\`, \`units-gradle\`, \`Units.java\`, обидва \`NOTES\` і **не** комітьте \`target/\`, \`build/\`, \`.gradle/\`. Тег \`lab14\`.
`
    }
  ],
  quiz: [
    {
      question: "Два різні файли з однаковим вмістом закомічено в один репозиторій. Скільки blob-об'єктів зберігає Git?",
      options: [
        "Два — по одному на файл",
        "Один: ідентифікатор blob — хеш вмісту, а імена файлів зберігаються в tree",
        "Нуль: Git зберігає лише різниці",
        "Залежить від розміру файлів"
      ],
      answer: 1,
      explanation: "Git — контентно-адресоване сховище: однаковий вміст дає однаковий хеш, тож обидва записи tree посилаються на той самий blob."
    },
    {
      question: "Чим git reset --mixed HEAD~1 відрізняється від --soft?",
      options: [
        "Нічим",
        "--mixed додатково скидає індекс до стану цільового коміту, але не чіпає робочий каталог",
        "--mixed видаляє зміни з робочого каталогу",
        "--mixed створює новий коміт"
      ],
      answer: 1,
      explanation: "--soft рухає лише гілку, --mixed — гілку й індекс, --hard — гілку, індекс і робочий каталог."
    },
    {
      question: "Модуль A напряму залежить від lib:2.0, а транзитивно (через B) — від lib:3.0. Яку версію обере Maven?",
      options: [
        "3.0 — найновішу",
        "2.0 — оголошену найближче до модуля в дереві залежностей",
        "Обидві",
        "Збирання впаде з помилкою конфлікту"
      ],
      answer: 1,
      explanation: "Maven використовує правило nearest wins; Gradle за замовчуванням обрав би найвищу версію."
    }
  ]
};
