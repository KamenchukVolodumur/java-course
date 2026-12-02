export const lab25 = {
  id: "Lab25",
  title: "Лабораторна 25: Процесор анотацій і діагностика JVM — генератор будівників і пошук витоків пам'яті",
  description: "Процесор анотацій на javax.annotation.processing — раунди, Elements і Types, генерування коду через Filer, повідомлення про помилки через Messager, реєстрація в META-INF/services і підключення в Maven; області пам'яті JVM, життєвий цикл класу, порівняння збирачів сміття за журналами GC, MXBean-и; сильні, м'які, слабкі й фантомні посилання, типові витоки пам'яті, jcmd, jstat, дамп купи й аналіз у VisualVM/MAT, GraalVM Native Image.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 13.1 «Процесори анотацій», 13.2 «JVM і збирання сміття» · **Час:** 3 год · **Бали:** 10

Дві незалежні частини. У першій ви напишете метапрограму, яка працює **всередині компілятора** і генерує Java-код (як Lombok, MapStruct чи Dagger, але чесно — без хаків у AST). У другій ви заглянете під капот JVM: як працює GC, як його налаштовувати і як знайти витік пам'яті в програмі, що «повільно помирає».

\`\`\`text
lab25/
├── pom.xml                      (батьківський)
├── builder-annotations/         @GenerateBuilder, @Required, @Immutable
├── builder-processor/           BuilderProcessor, ImmutableChecker
├── builder-demo/                класи з анотаціями + Demo
└── jvm-lab/                     MemoryInfo, GcBench, ImageCache, LeakyServer, Refs
\`\`\`

### Правила

* Процесор не використовує сторонніх бібліотек для генерування коду (JavaPoet — лише як бонус для порівняння).
* Згенерований код має компілюватися без попереджень і бути читабельним (відступи, імпорти).
* Усі виміри GC — з однаковим \`-Xmx\` і на тому самому навантаженні. Таблиці друкують самі програми-вимірювачі.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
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
\`\`\`

\`\`\`bash
java -Xmx256m -XX:+UseG1GC -Xlog:gc*:file=gc.log -jar app.jar
jcmd <pid> GC.heap_info          jcmd <pid> GC.class_histogram          jcmd <pid> GC.heap_dump heap.hprof
jstat -gcutil <pid> 1000
\`\`\`
`
    },
    {
      title: "Етап 1: Генератор будівників (3 б.)",
      content: `
### 1.1. Анотації (модуль builder-annotations)

| Анотація | Target | Retention |
| --- | --- | --- |
| \`@GenerateBuilder\` | \`TYPE\` | \`SOURCE\` |
| \`@Required\` | поля / компоненти record | \`SOURCE\` |

### 1.2. Процесор (модуль builder-processor)

Для

\`\`\`java
@GenerateBuilder
public record Flight(@Required String number, @Required String from, @Required String to,
                     LocalDateTime departure, int seats, List<String> crew) { }
\`\`\`

процесор генерує в тому самому пакеті \`FlightBuilder\`:

\`\`\`java
public final class FlightBuilder {
    private String number; ... private List<String> crew;
    public FlightBuilder number(String number) { this.number = number; return this; }
    ...
    public Flight build() {
        if (number == null) throw new IllegalStateException("number is required");
        ...
        return new Flight(number, from, to, departure, seats, crew);
    }
    public static FlightBuilder from(Flight source) { ... }   // копіювання для «зміни»
}
\`\`\`

Вимоги:

* і **records** (компоненти через \`getRecordComponents()\`), і **класи** (поля + публічний конструктор з усіма полями в тому ж порядку);
* типи полів — \`TypeMirror.toString()\`, включно з generics (\`java.util.List<java.lang.String>\`);
* пакет — \`processingEnv.getElementUtils().getPackageOf(e)\`.

### 1.3. Помилки компіляції

Кожна вказує на конкретний елемент через \`Messager.printMessage(ERROR, "...", element)\`:

| Ситуація | Повідомлення |
| --- | --- |
| \`@Required\` на примітивному полі | \`@Required makes no sense on primitive field 'seats'\` |
| клас без конструктора з усіма полями | підказка, якого конструктора не вистачає |
| вкладений або \`private\` клас з \`@GenerateBuilder\` | \`@GenerateBuilder requires a top-level non-private type\` |

### 1.4. Реєстрація і використання

1. \`META-INF/services/javax.annotation.processing.Processor\` у \`builder-processor\`.
2. У \`builder-demo\` — через \`maven-compiler-plugin\` → \`<annotationProcessorPaths>\`, а не як звичайна залежність.
3. Згенеровані файли — у \`target/generated-sources/annotations\`; переконайтеся, що IDE їх бачить.
4. \`Demo\` будує \`Flight\` через \`FlightBuilder\` і змінює його копію через \`FlightBuilder.from(...)\`.

### 1.5. Раунди обробки

Додайте тест: клас із \`@GenerateBuilder\` має поле типу, який сам згенеровано в першому раунді (\`FlightBuilder\`). Процесор не падає і не генерує файл двічі — \`Filer\` не кидає \`FilerException\`.
`
    },
    {
      title: "Етап 2: Перевірка незмінності (2 б.)",
      content: `
\`ImmutableChecker\` — другий процесор (або друга частина першого) для \`@Immutable\`.

### Правила

| Що | Порушення | Рівень |
| --- | --- | --- |
| клас | не \`final\` (record — автоматично \`final\`) | помилка |
| поля | не \`private final\` | помилка |
| тип поля | масив | помилка |
| тип поля | змінюваний клас (\`Date\`, \`StringBuilder\`, клас без \`@Immutable\`) | помилка |
| тип поля | \`List\`/\`Set\`/\`Map\` | **попередження** (\`Kind.WARNING\`): «поле може бути змінюваним, використайте List.copyOf у конструкторі» |

Дозволені типи: примітиви, \`String\`, обгортки, \`java.time.*\`, enum, інші \`@Immutable\`-типи.

* Порушення вказують на конкретне поле.
* Підтипи перевіряйте через \`Types.isAssignable\`/\`isSameType\` і \`Elements.getTypeElement("java.util.Collection")\`.

### Перевірка

| Клас | Результат компіляції |
| --- | --- |
| з \`public int x;\` | помилка на полі \`x\` |
| з \`Date created;\` | помилка на полі \`created\` |
| з \`private final List<String> tags;\` | компілюється з попередженням |
| record з \`String\` і \`LocalDate\` | компілюється без повідомлень |

Повідомлення компілятора містить ім'я файлу, рядок і ваш текст.
`
    },
    {
      title: "Етап 3: Пам'ять і збирачі сміття (3 б.)",
      content: `
### 3.1. MemoryInfo

Друкує:

* \`Runtime.maxMemory/totalMemory/freeMemory\`;
* усі пули з \`ManagementFactory.getMemoryPoolMXBeans()\` (Eden, Survivor, Old Gen, Metaspace, CodeCache) — поточний і максимальний розмір;
* \`GarbageCollectorMXBeans\` — назви збирачів, кількість збирань і загальний час.

Запустіть з різними GC і порівняйте назви збирачів.

### 3.2. Розмір об'єктів

Оцініть пам'ять (різниця використаної купи до і після створення, з \`System.gc()\` і паузою) і надрукуйте таблицю:

\`\`\`text
structure                     MB     bytes/element
int[1_000_000]                3.8    4
Integer[1_000_000]            19.1   20
ArrayList<Integer> (1M)       19.5   20
\`\`\`

Запустіть ще раз з \`-XX:-UseCompressedOops\` і додайте другий стовпчик.

### 3.3. Життєвий цикл класу

Клас \`Lazy\` зі статичним ініціалізатором, що друкує \`Lazy initialized\`. У \`main\`:

1. друк \`before\`;
2. \`Lazy.class.getName()\` — ініціалізатор ще **не** виконався;
3. \`Lazy.value()\` — тепер виконався.

Запустіть з \`-Xlog:class+load\` і знайдіть рядок завантаження \`Lazy\` між \`before\` і першим використанням.

### 3.4. GcBench

Навантаження впродовж 30 с:

* створює багато короткоживучих об'єктів (запити);
* тримає «кеш» з ~100 МБ довгоживучих, частково оновлюючи його.

\`GcBench\` сам рахує паузи: підписується на \`GarbageCollectionNotificationInfo\` (\`NotificationEmitter\` у кожного \`GarbageCollectorMXBean\`) і наприкінці друкує:

\`\`\`text
gc=G1 pauses=142 max=18 ms total=1204 ms requests=8123456
\`\`\`

Скрипт \`gc-bench.sh\` запускає \`GcBench\` з \`-Xmx512m\` і кожним із \`-XX:+UseSerialGC\`, \`-XX:+UseParallelGC\`, \`-XX:+UseG1GC\`, \`-XX:+UseZGC\` і зводить чотири рядки в таблицю. Ще два запуски: G1 з \`-XX:MaxGCPauseMillis=50\` і Parallel з \`-Xmn64m\`.
`
    },
    {
      title: "Етап 4: Посилання і витоки пам'яті (2 б.)",
      content: `
### 4.1. Типи посилань

| Клас / механізм | Що показати |
| --- | --- |
| \`ImageCache\` на \`SoftReference\` («зображення» по 1 МБ) | заповнення понад \`-Xmx\` — замість \`OutOfMemoryError\` GC очищає м'які посилання |
| \`WeakHashMap<Object, Metadata>\` | після зникнення сильних посилань на ключ запис зникає |
| \`ReferenceQueue\` + \`PhantomReference\` | сповіщення про зібраний об'єкт і звільнення пов'язаного нативного ресурсу |

Тест \`valueReferencingKeyLeaks()\`: якщо \`Metadata\` зберігає посилання на свій ключ, запис у \`WeakHashMap\` **не** зникає.

### 4.2. LeakyServer — три витоки

Наданий «сервер» обробляє запити. Додайте **три** класичні витоки, кожен — під своїм прапорцем:

| Прапорець | Витік |
| --- | --- |
| \`--leak-listeners\` | статичний \`List<Listener>\`: підписуються, але не відписуються |
| \`--leak-cache\` | \`HashMap\`-кеш без обмеження розміру з ключем, у якого \`hashCode\` змінюється після вставки |
| \`--leak-threadlocal\` | \`ThreadLocal\` з великим буфером у пулі потоків без \`remove()\` |

### 4.3. Діагностика

1. Запустіть з \`-Xmx128m -XX:+HeapDumpOnOutOfMemoryError\`.
2. Спостерігайте \`jstat -gcutil <pid> 1000\` (Old Gen росте після кожного Full GC) і \`jcmd <pid> GC.class_histogram\`.
3. Зніміть дамп \`jcmd <pid> GC.heap_dump leak.hprof\`, відкрийте у VisualVM або Eclipse MAT і знайдіть **шлях до GC root** для кожного витоку.

### 4.4. Виправлення

* Виправте всі три витоки — прапорці лишаються, але тепер вмикають виправлену поведінку.
* Тест \`noLeaks()\`: 50 000 запитів з усіма трьома прапорцями — використана купа після \`System.gc()\` не перевищує 20 МБ.

### 4.5. GraalVM Native Image (бонус, без балів)

* Зберіть \`MemoryInfo\` або \`builder-demo\` через \`native-image -jar ...\`; порівняйте час старту й RSS з JVM.
* Згенеруйте конфігурацію рефлексії агентом \`-agentlib:native-image-agent\`.

Закомітьте (без \`*.hprof\` і логів GC — вони великі), позначте тегом \`lab25\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Чому процесор анотацій не може додати метод в уже існуючий клас стандартними засобами?",
      options: [
        "Може, через Filer.modify",
        "API javax.annotation.processing дозволяє лише читати модель програми й створювати нові файли; зміну AST (як у Lombok) роблять через внутрішні API компілятора",
        "Через модульну систему",
        "Бо анотації мають RetentionPolicy.SOURCE"
      ],
      answer: 1,
      explanation: "Тому чисті процесори генерують окремі класи — FlightBuilder, Dagger-фабрики, MapStruct-реалізації."
    },
    {
      question: "На чому ґрунтується гіпотеза поколінь у збиранні сміття?",
      options: [
        "Старі об'єкти частіше стають сміттям",
        "Більшість об'єктів помирає молодими, тому дешеве часте збирання молодого покоління звільняє більшість пам'яті",
        "Об'єкти однакового розміру живуть однаково",
        "Усі об'єкти живуть до кінця програми"
      ],
      answer: 1,
      explanation: "Тому купу ділять на Young (Eden + Survivor) і Old, і молоде покоління збирають часто й швидко."
    },
    {
      question: "Яке посилання GC очищає лише тоді, коли пам'яті справді не вистачає?",
      options: [
        "WeakReference",
        "SoftReference",
        "PhantomReference",
        "Звичайне (сильне) посилання"
      ],
      answer: 1,
      explanation: "Слабкі посилання очищаються при першому ж збиранні, м'які — під тиском пам'яті, фантомні лише сповіщають про збирання."
    }
  ]
};
