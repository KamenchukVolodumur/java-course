export const lab20 = {
  id: "Lab20",
  title: "Лабораторна 20: Рефлексія — валідатор, DI-контейнер і локалізовані повідомлення",
  description: "Власні анотації з параметрами, мета-анотаціями, повторюваністю і TYPE_USE, вбудовані анотації і StackWalker; рефлексія над класами й records, приватні поля, успадковані члени, generics під час виконання, MethodHandle і VarHandle, динамічні проксі; міні-контейнер залежностей із виявленням циклів; ресурси і ResourceBundle, ServiceLoader, ідентичність класів у різних завантажувачах і відкриття пакетів у JPMS.",
  sections: [
    {
      title: "Перед початком",
      content: `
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
      title: "Етап 1: Анотації",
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

**Матеріал:** [Анотації → Оголошення анотації](#08-annotations/sec-1) · [Анотації → Параметри анотацій](#08-annotations/sec-2) · [Анотації → Мета-анотації](#08-annotations/sec-3)

### 1.2. Вбудовані анотації

| Де | Що зробити |
| --- | --- |
| старий \`Validator.check(Object)\` | \`@Deprecated(since = "2.0", forRemoval = true)\`; виклик у демо — з точковим \`@SuppressWarnings("removal")\` |
| \`<T> List<Violation> validateAll(T... objects)\` — перевіряє кілька об'єктів і повертає всі їхні порушення одним списком | \`@SafeVarargs\` |
| \`ConstraintCheck\` | \`@FunctionalInterface\` |

**Матеріал:** [Анотації → Вбудовані анотації](#08-annotations/sec-5)

### 1.3. Місце виклику

\`Violation\` містить поле \`origin\` — клас, метод і рядок коду, **звідки викликали** \`validate\`. Отримайте його через \`StackWalker.getInstance(RETAIN_CLASS_REFERENCE)\` і \`walk(s -> s.skip(...).findFirst())\`, пропустивши кадри самого валідатора.

**Матеріал:** [Анотації → Інформація про місце виклику](#08-annotations/sec-6)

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
      title: "Етап 2: Рефлексія — Validator і ObjectDescriber",
      content: `
### 2.1. Validator

\`List<Violation> validate(Object obj)\` перевіряє всі обмеження з етапу 1 на полях об'єкта і повертає список порушень; коректний об'єкт → порожній список. \`record Violation(String path, String message, Object invalidValue, String origin)\`: шлях до поля (\`age\`, \`address.city\`, \`tags[2]\`), повідомлення, хибне значення і місце виклику. Наприклад, \`User\` з \`age = 200\` і \`@Range(min = 0, max = 150)\` → одне порушення з \`path = "age"\` і \`invalidValue = 200\`. \`message\` поки що — ключ \`"{range.out}"\`, а на етапі 4 стане текстом «має бути від 0 до 150».

| Що | Як |
| --- | --- |
| **класи** | усі поля, включно з \`private\` і **успадкованими** — обхід \`getSuperclass()\` до \`Object\` |
| **records** | \`getRecordComponents()\` і accessor |
| вкладена валідація | поле, тип якого позначений \`@Validated\`, перевіряється рекурсивно; шлях — \`address.city\` |
| TYPE_USE | \`List<@NotBlank String> tags\`: \`field.getAnnotatedType()\` → \`AnnotatedParameterizedType\` → \`getAnnotatedActualTypeArguments()[0]\`; шлях — \`tags[2]\` |
| параметри методів | \`validateParameters(Method m, Object[] args)\` — перевіряє аргументи \`args\` виклику \`m\` за анотаціями на параметрах; через \`m.getParameters()\`; шлях — ім'я параметра |

Щоб ім'я параметра було \`email\`, а не \`arg0\`, увімкніть у \`pom.xml\` прапорець компілятора \`-parameters\` (\`<parameters>true</parameters>\` у \`maven-compiler-plugin\`).

**Матеріал:** [Рефлексія → Власні анотації під час виконання](#08-reflection/sec-7) · [Рефлексія → Члени класу](#08-reflection/sec-2-h1) · [Рефлексія → Поля і приватні члени](#08-reflection/sec-3-h2)

### 2.2. ObjectDescriber

\`String describe(Class<?> type)\` повертає опис класу в стилі Java-оголошення: заголовок класу з надкласом та інтерфейсами, далі поля, конструктори й методи з модифікаторами (\`Modifier.toString\`) і повними типами:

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

**Матеріал:** [Рефлексія → Інформація про клас](#08-reflection/sec-2-h0) · [Рефлексія → Generics і рефлексія](#08-reflection/sec-6)

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`genericSuperclass()\` | для \`UserRepository\` аргументи \`Repository\` — \`User\` і \`Long\`; для \`new ArrayList<String>()\` — лише змінна типу \`E\`; для анонімного \`new ArrayList<String>() {}\` — \`String\` |
| \`bridgeMethod()\` | у класі \`User implements Comparable<User>\` є метод \`compareTo(Object)\` з \`isBridge() == true\`; \`describe\` його не друкує |
| \`parameterNames()\` | \`getParameters()[0].getName()\` методу \`register(String email, int age)\` — \`email\` |
`
    },
    {
      title: "Етап 3: DI-контейнер",
      content: `
\`\`\`java
var c = new Container()
        .bind(Clock.class, SystemClock.class)
        .properties(Path.of("app.properties"))
        .scan(UserService.class, UserRepository.class, AuditLog.class);
UserService service = c.get(UserService.class);
\`\`\`

### 3.1. Створення об'єктів

| Метод | Що робить |
| --- | --- |
| \`<T> Container bind(Class<T> type, Class<? extends T> impl)\` | запам'ятовує, яку реалізацію створювати, коли просять інтерфейс \`type\` |
| \`Container properties(Path file)\` | завантажує значення для \`@Value\` з \`.properties\`-файлу |
| \`Container scan(Class<?>... components)\` | реєструє класи, якими керуватиме контейнер |
| \`<T> T get(Class<T> type)\` | повертає готовий об'єкт \`type\` з усіма залежностями; невідомий тип (не зареєстрований і не прив'язаний) → \`IllegalArgumentException\` |

\`bind\`, \`properties\` і \`scan\` повертають \`this\`, тож їх можна з'єднувати в ланцюжок.

* \`@Component\` позначає класи, якими керує контейнер; кожен — **синглтон** у межах контейнера (кеш \`Map<Class<?>, Object>\`).
* Конструктор — єдиний з \`@Inject\` (або єдиний публічний).
* Аргументи розв'язуються рекурсивно; інтерфейс шукається через \`bind\`.
* **Цикли**: \`A → B → A\` → \`IllegalStateException("dependency cycle: A -> B -> A")\` (стек у \`LinkedHashSet\`).

**Матеріал:** [Рефлексія → Конструктори](#08-reflection/sec-3-h1) · [Рефлексія → Члени класу](#08-reflection/sec-2-h1)

### 3.2. @Value і @PostConstruct

| Анотація | Механізм | Вимоги |
| --- | --- | --- |
| \`@Value("db.url") private String url;\` | \`VarHandle\` | значення з \`app.properties\`; перетворення \`String\` → \`int\`/\`long\`/\`boolean\`/\`Duration\` за типом поля |
| \`@PostConstruct\` | \`MethodHandle\` (\`lookup.unreflect(method)\`) | викликається після ін'єкції |

**Матеріал:** [Рефлексія → Поля і приватні члени](#08-reflection/sec-3-h2) · [Рефлексія → Методи](#08-reflection/sec-3-h0)

### 3.3. @Timed — динамічний проксі

\`@Timed\` на інтерфейсі сервісу: \`c.get(UserService.class)\` повертає **динамічний проксі** (\`Proxy.newProxyInstance\`):

* вимірює час кожного виклику й друкує \`UserService.register took 3 ms\`;
* винятки цільового методу розгортаються з \`InvocationTargetException\` — назовні летить оригінальний виняток.

**Матеріал:** [Рефлексія → Динамічні проксі](#08-reflection/sec-8)

### 3.4. ReflectionBench

Програма з \`main\`: 10 млн викликів одного методу трьома способами і таблиця часу:

\`\`\`text
direct:                    12 ms
MethodHandle (static final): 15 ms
Method.invoke:             180 ms
\`\`\`

Результат кожного виклику підсумовуйте й друкуйте, щоб JIT не викинув цикл.

**Матеріал:** [Рефлексія → Швидкий доступ: MethodHandle і VarHandle](#08-reflection/sec-4)
`
    },
    {
      title: "Етап 4: Ресурси, завантажувачі класів, модулі",
      content: `
### 4.1. ResourceBundle

* \`ValidationMessages.properties\` (англійська, за замовчуванням) і \`ValidationMessages_uk.properties\`.
* Параметри в повідомленнях: \`range.out=має бути від {min} до {max}\` (\`MessageFormat\` або власна підстановка).
* \`Validator\` приймає \`Locale\`. Для \`Locale.FRENCH\` (файлу немає) повідомлення мають бути англійськими **незалежно від мови системи** — використайте \`ResourceBundle.Control.getNoFallbackControl(FORMAT_DEFAULT)\`.
* Конфігурацію за замовчуванням читайте через \`getClass().getResourceAsStream("/app.properties")\`.

**Матеріал:** [Модулі й завантажувачі класів → Локалізовані ресурси](#08-modules-classloaders/sec-2) · [Модулі й завантажувачі класів → Ресурси](#08-modules-classloaders/sec-1)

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

**Матеріал:** [Модулі й завантажувачі класів → Система плагінів на ServiceLoader](#08-modules-classloaders/sec-5)

### 4.3. Ідентичність класів

Завантажте клас з \`iban-plugin\` двома різними \`URLClassLoader\` (з \`parent = null\` або платформним) і перевірте в тесті:

| Перевірка | Очікується |
| --- | --- |
| \`c1 == c2\` | \`false\` |
| \`c1.getName().equals(c2.getName())\` | \`true\` |
| \`c2.cast(c1.getDeclaredConstructor().newInstance())\` | \`ClassCastException\` |

Закривайте завантажувачі через try-with-resources.

**Матеріал:** [Модулі й завантажувачі класів → Ідентичність класу](#08-modules-classloaders/sec-3-h0) · [Модулі й завантажувачі класів → Динамічне завантаження класів](#08-modules-classloaders/sec-4)

### 4.4. JPMS

1. Оформіть три модулі: \`pl.mini.app\`, \`pl.mini.validation\`, \`pl.mini.di\`.
2. \`pl.mini.app\` **не** відкриває \`pl.mini.app.model\` — запустіть і отримайте \`InaccessibleObjectException\` при \`setAccessible\`.
3. Виправте через \`opens pl.mini.app.model to pl.mini.validation, pl.mini.di;\`.

**Матеріал:** [Модулі й завантажувачі класів → Модулі JPMS](#08-modules-classloaders/sec-6) · [Рефлексія на рівні модуля і пакета](#08-reflection/sec-5)

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`resourcePaths()\` | \`getClass().getResource("/app.properties")\` — є; відносний \`getResource("app.properties")\` з класу в пакеті — \`null\`; \`getClassLoader().getResource("app.properties")\` — є |
| \`frenchFallsBackToDefault()\` | повідомлення для \`Locale.FRENCH\` збігаються з англійськими |
| \`ukrainianMessage()\` | \`@Range(min = 1, max = 5)\` → \`має бути від 1 до 5\` |

Закомітьте, позначте тегом \`lab20\` і запуште.
`
    }
  ]
};
