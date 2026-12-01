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
* Усі виміри GC — з однаковим \`-Xmx\` і на тому самому навантаженні. Таблиці й висновки — у \`NOTES.md\`.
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
### Анотації (модуль builder-annotations)

* \`@GenerateBuilder\` — \`@Target(TYPE)\`, \`@Retention(SOURCE)\`: ❓ чому \`SOURCE\` достатньо для процесора і що це дає розміру class-файлів?
* \`@Required\` — на полях / компонентах record.

### Процесор (модуль builder-processor)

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

* Підтримайте і **records** (компоненти через \`getRecordComponents()\`), і **класи** (поля + публічний конструктор з усіма полями в тому ж порядку).
* Типи полів беріть як \`TypeMirror\` і друкуйте через \`toString()\` — включно з generics (\`java.util.List<java.lang.String>\`). Пакет — через \`processingEnv.getElementUtils().getPackageOf(e)\`.
* \`@Required\` на примітивному полі — **помилка компіляції** з вказанням на це поле (\`Messager.printMessage(ERROR, "...", fieldElement)\`).
* Клас без відповідного конструктора — помилка з підказкою, якого конструктора не вистачає.
* Вкладений або \`private\` клас з \`@GenerateBuilder\` — помилка.

### Реєстрація і використання

* \`META-INF/services/javax.annotation.processing.Processor\` у \`builder-processor\`.
* У \`builder-demo\` процесор підключається через \`maven-compiler-plugin\` → \`<annotationProcessorPaths>\` (не як звичайна залежність). ❓ Чому з JDK 23 процесори з classpath більше не запускаються автоматично і що робить \`-proc:full\`?
* Знайдіть згенеровані файли в \`target/generated-sources/annotations\` і переконайтеся, що IDE їх бачить.
* ❓ Що таке **раунди** обробки? Що станеться, якщо згенерований \`FlightBuilder\` сам позначити \`@GenerateBuilder\`? Чому процесор не може **змінити** існуючий клас і як тоді працює Lombok?
`
    },
    {
      title: "Етап 2: Перевірка незмінності (2 б.)",
      content: `
\`ImmutableChecker\` — другий процесор (або друга частина першого) для \`@Immutable\`:

* Клас має бути \`final\` (record — автоматично).
* Усі поля — \`private final\`.
* Типи полів: примітиви, \`String\`, обгортки, \`java.time.*\`, інші \`@Immutable\`-типи, enum; для \`List\`/\`Set\`/\`Map\` — **попередження** (\`Kind.WARNING\`) «поле може бути змінюваним, використайте List.copyOf у конструкторі».
* Масив у полі — помилка.
* Порушення вказують на конкретне поле. Використайте \`Types.isAssignable\`/\`isSameType\` і \`Elements.getTypeElement("java.util.Collection")\` для перевірки підтипів.

Перевірка: клас з \`public int x;\` або \`Date created;\` не компілюється; повідомлення компілятора містить ім'я файлу, рядок і ваш текст.

❓ Порівняйте ваш підхід з екосистемою: Lombok (\`@Builder\`, \`@Value\`), Immutables, MapStruct, Dagger, AutoValue, Micronaut. Що з них — процесори, що генерують нові файли, а що змінює AST?
`
    },
    {
      title: "Етап 3: Пам'ять і збирачі сміття (3 б.)",
      content: `
### MemoryInfo

* Друкує \`Runtime.maxMemory/totalMemory/freeMemory\`, а через \`ManagementFactory.getMemoryPoolMXBeans()\` — усі пули (Eden, Survivor, Old Gen, Metaspace, CodeCache) з поточним і максимальним розміром.
* \`GarbageCollectorMXBeans\` — назви збирачів, кількість збирань і загальний час. Запустіть з різними GC і порівняйте назви.
* ❓ Які області пам'яті JVM спільні для всіх потоків, а які — свої в кожного? Де лежить: локальна змінна \`int\`, об'єкт, на який вона посилається, байт-код методу, статичне поле, рядок-літерал?

### Розмір об'єкта і життєвий цикл класу

* Оцініть пам'ять \`int[1_000_000]\`, \`Integer[1_000_000]\` (заповнений різними значеннями) і \`ArrayList<Integer>\` з мільйоном елементів: різниця використаної купи до і після створення (з \`System.gc()\` і паузою). ❓ Поясніть результат через заголовок об'єкта (mark word + class pointer), compressed oops і вирівнювання.
* Запустіть \`-Xlog:class+load\` і покажіть, що клас завантажується лише при першому використанні, а його статичний ініціалізатор виконується ще пізніше (при першому активному використанні). ❓ Етапи: loading → linking (verification, preparation, resolution) → initialization.

### GcBench

* Навантаження: впродовж 30 с створює багато короткоживучих об'єктів (запити) і тримає «кеш» з ~100 МБ довгоживучих, частково оновлюючи його.
* Запустіть з \`-Xmx512m\` і \`-XX:+UseSerialGC\`, \`-XX:+UseParallelGC\`, \`-XX:+UseG1GC\`, \`-XX:+UseZGC\`. Збирайте \`-Xlog:gc:file=gc-<name>.log\`.

| GC | Кількість пауз | Максимальна пауза | Сумарний час пауз | Оброблено запитів (пропускна здатність) |
| --- | --- | --- | --- | --- |

* ❓ Поясніть результати через гіпотезу поколінь, stop-the-world, і компроміс «пропускна здатність — затримка — пам'ять». Що змінять \`-XX:MaxGCPauseMillis=50\` для G1 і \`-Xmn\` для Parallel?
`
    },
    {
      title: "Етап 4: Посилання і витоки пам'яті (2 б.)",
      content: `
### Типи посилань

* \`ImageCache\` — кеш «зображень» по 1 МБ на \`SoftReference\`: заповніть його понад \`-Xmx\` і покажіть, що замість \`OutOfMemoryError\` GC очищає м'які посилання.
* \`WeakHashMap<Object, Metadata>\` — метадані, прив'язані до об'єктів: після зникнення сильних посилань на ключ запис зникає. ❓ Чому значення не повинно посилатися на ключ?
* \`ReferenceQueue\` + \`PhantomReference\`: отримайте сповіщення про те, що об'єкт зібрано, і звільніть пов'язаний нативний ресурс. Порівняйте з \`Cleaner\` (лабораторна 17).

### LeakyServer — знайдіть витік

Наданий «сервер» обробляє запити й поступово з'їдає пам'ять. Додайте в нього **три** класичні витоки (кожен вмикається прапорцем):

1. статичний \`List<Listener>\`, куди підписуються, але ніколи не відписуються;
2. \`HashMap\`-кеш без обмеження розміру з ключем, у якого \`hashCode\` змінюється після вставки;
3. \`ThreadLocal\` з великим буфером у пулі потоків без \`remove()\`.

* Запустіть з \`-Xmx128m -XX:+HeapDumpOnOutOfMemoryError\`. Спостерігайте \`jstat -gcutil <pid> 1000\` (Old Gen росте після кожного Full GC) і \`jcmd <pid> GC.class_histogram\`.
* Зніміть дамп \`jcmd <pid> GC.heap_dump leak.hprof\`, відкрийте у VisualVM або Eclipse MAT, знайдіть **dominator tree** і **шлях до GC root** для кожного витоку. Скріншот не потрібен — опишіть ланцюжок посилань текстом.
* Виправте всі три витоки і покажіть, що графік зайнятої пам'яті став «пилкою».

### GraalVM Native Image (бонус, без балів)

* Зберіть \`MemoryInfo\` або \`builder-demo\` через \`native-image -jar ...\`. Порівняйте час старту й споживання пам'яті (RSS) з JVM. ❓ Що перестане працювати без конфігурації рефлексії і як допомагає агент \`-agentlib:native-image-agent\`?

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
