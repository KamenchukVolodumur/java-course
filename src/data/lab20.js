export const lab20 = {
  id: "Lab20",
  title: "Лабораторна 20: Рефлексія — валідатор, DI-контейнер і локалізовані повідомлення",
  description: "Власні анотації з параметрами, мета-анотаціями, повторюваністю і TYPE_USE, вбудовані анотації і StackWalker; рефлексія над класами й records, приватні поля, успадковані члени, generics під час виконання, MethodHandle і VarHandle, динамічні проксі; міні-контейнер залежностей із виявленням циклів; ресурси і ResourceBundle, ServiceLoader, ідентичність класів у різних завантажувачах і відкриття пакетів у JPMS.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 08.1 «Анотації», 08.2 «Рефлексія», 08.3 «Модулі й завантажувачі класів» · **Час:** 3 год · **Бали:** 10

У лабораторній 07 ви писали міні-JUnit, JSON-серіалізатор і плагіни. Тепер — дві інші класичні задачі, які фреймворки (Bean Validation, Spring, Guice) розв'язують рефлексією: **декларативна валідація** і **впровадження залежностей**.

\`\`\`text
validation/ (модуль pl.mini.validation)
└── pl/mini/validation/
    ├── constraints/   NotBlank, Range, Pattern, Patterns, Email, Size, Validated
    ├── Validator.java, Violation.java, ConstraintProvider.java
    └── ObjectDescriber.java
di/ (модуль pl.mini.di)
└── pl/mini/di/        Component, Inject, Value, PostConstruct, Timed, Container
app/ (модуль pl.mini.app)
└── pl/mini/app/       AppMain, model/, service/
    resources/         ValidationMessages*.properties, app.properties
iban-plugin/           окремий JAR з додатковим обмеженням @Iban
\`\`\`

Можна почати з одного Maven-модуля, а на етапі 4 розділити на модулі.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT})
@Repeatable(Patterns.class)
public @interface Pattern {
    String regexp();
    String message() default "{pattern.mismatch}";
}
\`\`\`

\`\`\`java
for (RecordComponent rc : type.getRecordComponents()) {
    Object value = rc.getAccessor().invoke(obj);
    Range r = rc.getAnnotation(Range.class);
}
Field f = type.getDeclaredField("secret");
f.setAccessible(true);                              // InaccessibleObjectException, якщо модуль не opens
\`\`\`

\`\`\`java
VarHandle vh = MethodHandles.privateLookupIn(type, MethodHandles.lookup())
        .findVarHandle(type, "port", int.class);
vh.set(instance, 8080);
\`\`\`
`
    },
    {
      title: "Етап 1: Анотації (2 б.)",
      content: `
### 1.1. Обмеження

| Анотація | Параметри | Перевіряє |
| --- | --- | --- |
| \`@NotBlank\` | \`message\` | рядок не \`null\` і не з самих пробілів |
| \`@Range\` | \`long min() default Long.MIN_VALUE\`, \`long max() default Long.MAX_VALUE\`, \`message\` | число в межах |
| \`@Size\` | \`int min() default 0\`, \`int max()\`, \`message\` | довжина рядка / розмір колекції |
| \`@Pattern\` | \`String regexp()\`, \`message\` | збіг з регулярним виразом; **повторювана** (\`@Patterns\` — контейнер) |
| \`@Email\` | — | **складена**: сама позначена \`@NotBlank\` і \`@Pattern(regexp = "...")\` |
| \`@Validated\` | — | на класі; \`@Inherited\` і \`@Documented\` |

* Усі обмеження — \`@Retention(RUNTIME)\`.
* \`@Target\` — \`FIELD\`, \`RECORD_COMPONENT\`, \`PARAMETER\` і **\`TYPE_USE\`** (щоб писати \`List<@NotBlank String> tags\`).
* \`message\` за замовчуванням — ключ у фігурних дужках (\`"{range.out}"\`); на етапі 4 він розв'язується через \`ResourceBundle\`.

### 1.2. Вбудовані анотації

| Де | Що зробити |
| --- | --- |
| старий \`Validator.check(Object)\` | \`@Deprecated(since = "2.0", forRemoval = true)\`; виклик у демо — з точковим \`@SuppressWarnings("removal")\` |
| \`static <T> List<Violation> validateAll(T... objects)\` | \`@SafeVarargs\` |
| \`ConstraintCheck\` | \`@FunctionalInterface\` |

### 1.3. Місце виклику

\`Violation\` містить поле \`origin\` — клас, метод і рядок коду, **звідки викликали** \`validate\`. Отримайте його через \`StackWalker.getInstance(RETAIN_CLASS_REFERENCE)\` і \`walk(s -> s.skip(...).findFirst())\`, пропустивши кадри самого валідатора.

### Тести

Власний \`AnnotationsTest\`:

| Тест | Що перевірити |
| --- | --- |
| \`retention()\` | анотація \`@Forgotten\` без \`@Retention\` на полі: \`field.getAnnotation(Forgotten.class)\` → \`null\` |
| \`repeatable()\` | поле з двома \`@Pattern\`: \`getAnnotationsByType(Pattern.class)\` повертає 2, а \`getAnnotation(Pattern.class)\` — \`null\` |
| \`composed()\` | \`Email.class.getAnnotation(NotBlank.class)\` не \`null\` |
| \`inherited()\` | підклас класу з \`@Validated\` теж має \`@Validated\` |
| \`origin()\` | \`origin\` порушення вказує на метод тесту |
`
    },
    {
      title: "Етап 2: Рефлексія — Validator і ObjectDescriber (3 б.)",
      content: `
### 2.1. Validator

\`List<Violation> validate(Object obj)\`, де \`record Violation(String path, String message, Object invalidValue, String origin)\`.

| Що | Як |
| --- | --- |
| **класи** | усі поля, включно з \`private\` і **успадкованими** — обхід \`getSuperclass()\` до \`Object\` |
| **records** | \`getRecordComponents()\` і accessor |
| вкладена валідація | поле, тип якого позначений \`@Validated\`, перевіряється рекурсивно; шлях — \`address.city\` |
| TYPE_USE | \`List<@NotBlank String> tags\`: \`field.getAnnotatedType()\` → \`AnnotatedParameterizedType\` → \`getAnnotatedActualTypeArguments()[0]\`; шлях — \`tags[2]\` |
| параметри методів | \`validateParameters(Method m, Object[] args)\` через \`m.getParameters()\`; шлях — ім'я параметра |

Щоб ім'я параметра було \`email\`, а не \`arg0\`, увімкніть у \`pom.xml\` прапорець компілятора \`-parameters\` (\`<parameters>true</parameters>\` у \`maven-compiler-plugin\`).

### 2.2. ObjectDescriber

\`String describe(Class<?> type)\` друкує в стилі Java-оголошення, з модифікаторами (\`Modifier.toString\`):

\`\`\`text
public class pl.mini.app.service.UserRepository extends pl.mini.app.service.Repository<pl.mini.app.model.User, java.lang.Long>
    implements java.lang.AutoCloseable
  fields:
    private final java.util.Map<java.lang.Long, pl.mini.app.model.User> storage
  constructors:
    public UserRepository(pl.mini.app.service.Clock)
  methods:
    public java.util.Optional<pl.mini.app.model.User> findById(java.lang.Long)
    ...
\`\`\`

* Узагальнені типи — через \`getGenericSuperclass()\`, \`getGenericType()\`, \`getGenericReturnType()\` (\`ParameterizedType.getActualTypeArguments()\`).
* Методи відсортовані за назвою.
* Синтетичні й bridge-методи пропущені (\`isSynthetic\`, \`isBridge\`).

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`genericSuperclass()\` | для \`UserRepository\` аргументи \`Repository\` — \`User\` і \`Long\`; для \`new ArrayList<String>()\` — лише змінна типу \`E\`; для анонімного \`new ArrayList<String>() {}\` — \`String\` |
| \`bridgeMethod()\` | у класі \`User implements Comparable<User>\` є метод \`compareTo(Object)\` з \`isBridge() == true\`; \`describe\` його не друкує |
| \`parameterNames()\` | \`getParameters()[0].getName()\` методу \`register(String email, int age)\` — \`email\` |
`
    },
    {
      title: "Етап 3: DI-контейнер (3 б.)",
      content: `
\`\`\`java
var c = new Container()
        .bind(Clock.class, SystemClock.class)
        .properties(Path.of("app.properties"))
        .scan(UserService.class, UserRepository.class, AuditLog.class);
UserService service = c.get(UserService.class);
\`\`\`

### 3.1. Створення об'єктів

* \`@Component\` позначає класи, якими керує контейнер; кожен — **синглтон** у межах контейнера (кеш \`Map<Class<?>, Object>\`).
* Конструктор — єдиний з \`@Inject\` (або єдиний публічний).
* Аргументи розв'язуються рекурсивно; інтерфейс шукається через \`bind\`.
* **Цикли**: \`A → B → A\` → \`IllegalStateException("dependency cycle: A -> B -> A")\` (стек у \`LinkedHashSet\`).

### 3.2. @Value і @PostConstruct

| Анотація | Механізм | Вимоги |
| --- | --- | --- |
| \`@Value("db.url") private String url;\` | \`VarHandle\` | значення з \`app.properties\`; перетворення \`String\` → \`int\`/\`long\`/\`boolean\`/\`Duration\` за типом поля |
| \`@PostConstruct\` | \`MethodHandle\` (\`lookup.unreflect(method)\`) | викликається після ін'єкції |

### 3.3. @Timed — динамічний проксі

\`@Timed\` на інтерфейсі сервісу: \`c.get(UserService.class)\` повертає **динамічний проксі** (\`Proxy.newProxyInstance\`):

* вимірює час кожного виклику й друкує \`UserService.register took 3 ms\`;
* винятки цільового методу розгортаються з \`InvocationTargetException\` — назовні летить оригінальний виняток.

### 3.4. ReflectionBench

Програма з \`main\`: 10 млн викликів одного методу трьома способами і таблиця часу:

\`\`\`text
direct:                    12 ms
MethodHandle (static final): 15 ms
Method.invoke:             180 ms
\`\`\`

Результат кожного виклику підсумовуйте й друкуйте, щоб JIT не викинув цикл.
`
    },
    {
      title: "Етап 4: Ресурси, завантажувачі класів, модулі (2 б.)",
      content: `
### 4.1. ResourceBundle

* \`ValidationMessages.properties\` (англійська, за замовчуванням) і \`ValidationMessages_uk.properties\`.
* Параметри в повідомленнях: \`range.out=має бути від {min} до {max}\` (\`MessageFormat\` або власна підстановка).
* \`Validator\` приймає \`Locale\`. Для \`Locale.FRENCH\` (файлу немає) повідомлення мають бути англійськими **незалежно від мови системи** — використайте \`ResourceBundle.Control.getNoFallbackControl(FORMAT_DEFAULT)\`.
* Конфігурацію за замовчуванням читайте через \`getClass().getResourceAsStream("/app.properties")\`.

### 4.2. ServiceLoader

\`\`\`java
interface ConstraintProvider {
    Class<? extends Annotation> annotation();
    ConstraintCheck check();
}
\`\`\`

Окремий JAR \`iban-plugin\` реєструє \`IbanConstraintProvider\`:

* у \`META-INF/services/pl.mini.validation.ConstraintProvider\`;
* і через \`provides ... with ...\` у \`module-info\`.

Додавши JAR до classpath/module-path, \`@Iban\` починає працювати **без змін** у коді валідатора.

### 4.3. Ідентичність класів

Завантажте клас з \`iban-plugin\` двома різними \`URLClassLoader\` (з \`parent = null\` або платформним) і перевірте в тесті:

| Перевірка | Очікується |
| --- | --- |
| \`c1 == c2\` | \`false\` |
| \`c1.getName().equals(c2.getName())\` | \`true\` |
| \`c2.cast(c1.getDeclaredConstructor().newInstance())\` | \`ClassCastException\` |

Закривайте завантажувачі через try-with-resources.

### 4.4. JPMS

1. Оформіть три модулі: \`pl.mini.app\`, \`pl.mini.validation\`, \`pl.mini.di\`.
2. \`pl.mini.app\` **не** відкриває \`pl.mini.app.model\` — запустіть і отримайте \`InaccessibleObjectException\` при \`setAccessible\`.
3. Виправте через \`opens pl.mini.app.model to pl.mini.validation, pl.mini.di;\`.

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`resourcePaths()\` | \`getClass().getResource("/app.properties")\` — є; відносний \`getResource("app.properties")\` з класу в пакеті — \`null\`; \`getClassLoader().getResource("app.properties")\` — є |
| \`frenchFallsBackToDefault()\` | повідомлення для \`Locale.FRENCH\` збігаються з англійськими |
| \`ukrainianMessage()\` | \`@Range(min = 1, max = 5)\` → \`має бути від 1 до 5\` |

Закомітьте, позначте тегом \`lab20\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Анотацію оголошено без @Retention. Чи побачить її field.getAnnotation(...) під час виконання?",
      options: [
        "Так, RUNTIME — значення за замовчуванням",
        "Ні: за замовчуванням CLASS — анотація є в class-файлі, але не доступна через рефлексію",
        "Ні, вона видаляється компілятором (SOURCE)",
        "Так, але лише для public полів"
      ],
      answer: 1,
      explanation: "Для рефлексії потрібно явно вказати @Retention(RetentionPolicy.RUNTIME)."
    },
    {
      question: "Чому class UserRepository extends Repository<User, Long> дозволяє дізнатися User і Long через рефлексію, хоча generics стираються?",
      options: [
        "Стирання не стосується класів з пакета java",
        "Параметризований тип надкласу записується в сигнатуру class-файлу; getGenericSuperclass() повертає ParameterizedType із фактичними аргументами",
        "JVM зберігає типи всіх об'єктів",
        "Це можливо лише в режимі налагодження"
      ],
      answer: 1,
      explanation: "Стираються типи екземплярів (new ArrayList<String>()), а сигнатури оголошень (надкласи, поля, методи) зберігаються в атрибуті Signature."
    },
    {
      question: "Той самий клас завантажено двома різними завантажувачами. Що поверне c1 == c2?",
      options: [
        "true — однакове повне ім'я",
        "false: клас ідентифікується парою «ім'я + завантажувач», і приведення між ними дасть ClassCastException",
        "Залежить від порядку завантаження",
        "Друге завантаження кине LinkageError"
      ],
      answer: 1,
      explanation: "Різні завантажувачі створюють різні типи навіть з однакових байтів."
    }
  ]
};
