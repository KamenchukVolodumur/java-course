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
### Обмеження

| Анотація | Параметри | Перевіряє |
| --- | --- | --- |
| \`@NotBlank\` | \`message\` | рядок не \`null\` і не з самих пробілів |
| \`@Range\` | \`long min() default Long.MIN_VALUE\`, \`long max() default Long.MAX_VALUE\`, \`message\` | число в межах |
| \`@Size\` | \`int min() default 0\`, \`int max()\`, \`message\` | довжина рядка / розмір колекції |
| \`@Pattern\` | \`String regexp()\`, \`message\` | збіг з регулярним виразом; **повторювана** (\`@Patterns\` — контейнер) |
| \`@Email\` | — | **складена** анотація: сама позначена \`@NotBlank\` і \`@Pattern(regexp = "...")\` |
| \`@Validated\` | — | на класі; \`@Inherited\` і \`@Documented\` |

* Усі обмеження — \`@Retention(RUNTIME)\`. \`@Target\` — \`FIELD\`, \`RECORD_COMPONENT\`, \`PARAMETER\` і **\`TYPE_USE\`** (щоб писати \`List<@NotBlank String> tags\`).
* \`message\` за замовчуванням — ключ у фігурних дужках (\`"{range.out}"\`), який на етапі 4 розв'язується через \`ResourceBundle\`.

❓ У \`NOTES.md\`:

* Що буде, якщо забути \`@Retention(RUNTIME)\`? Яке значення за замовчуванням і де тоді «живе» анотація?
* Чим \`@Target(TYPE_USE)\` відрізняється від \`FIELD\` для \`@NotBlank String name\`? Де ще можна поставити TYPE_USE-анотацію (\`new @NotBlank String()\`, \`throws\`, приведення)?
* Які типи дозволені для параметрів анотацій і чому там не можна \`Integer\` чи \`List<String>\`?

### Вбудовані анотації

* Позначте старий метод \`Validator.check(Object)\` як \`@Deprecated(since = "2.0", forRemoval = true)\` і покажіть попередження компілятора при виклику; приберіть його точково \`@SuppressWarnings("removal")\`.
* Метод \`static <T> List<Violation> validateAll(T... objects)\` — позначте \`@SafeVarargs\` і поясніть, яке попередження він прибирає (heap pollution) і чому метод мусить бути \`final\`/\`static\`/\`private\`.
* Інтерфейс-обробник обмеження \`ConstraintCheck\` — \`@FunctionalInterface\`.

### Інформація про місце виклику

* \`Violation\` містить поле \`origin\` — клас, метод і рядок коду, **звідки викликали** \`validate\`. Отримайте його через \`StackWalker.getInstance(RETAIN_CLASS_REFERENCE)\` і \`walk(s -> s.skip(...).findFirst())\`, пропустивши кадри самого валідатора. ❓ Чому це краще за \`new Throwable().getStackTrace()\`?
`
    },
    {
      title: "Етап 2: Рефлексія — Validator і ObjectDescriber (3 б.)",
      content: `
### Validator

* \`List<Violation> validate(Object obj)\` для **класів** (усі поля, включно з \`private\` і **успадкованими** — обхід \`getSuperclass()\` до \`Object\`) і для **records** (через \`getRecordComponents()\` і accessor).
* Вкладена валідація: поле, тип якого позначений \`@Validated\`, перевіряється рекурсивно; шлях порушення — \`address.city\`.
* TYPE_USE: для \`List<@NotBlank String> tags\` отримайте \`field.getAnnotatedType()\`, приведіть до \`AnnotatedParameterizedType\`, візьміть \`getAnnotatedActualTypeArguments()[0]\` і перевірте кожен елемент. Шлях — \`tags[2]\`.
* Параметри методів: \`validateParameters(Method m, Object[] args)\` для анотацій на параметрах (\`m.getParameters()\`, \`getParameterAnnotations()\`). ❓ Чому імена параметрів — \`arg0\`, \`arg1\`, і як отримати справжні (\`-parameters\`)?
* \`record Violation(String path, String message, Object invalidValue, String origin)\`.

### ObjectDescriber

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

* Узагальнені типи — через \`getGenericSuperclass()\`, \`getGenericType()\`, \`getGenericReturnType()\` (\`ParameterizedType.getActualTypeArguments()\`). ❓ Чому фактичні аргументи \`Repository<User, Long>\` доступні під час виконання, хоча generics стираються? Чи можна так само дізнатися \`T\` для \`new ArrayList<String>()\`?
* Методи відсортовані за назвою; синтетичні й bridge-методи пропущені (\`isSynthetic\`, \`isBridge\`) — ❓ поясніть, звідки береться bridge-метод.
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

* \`@Component\` позначає класи, якими керує контейнер; кожен — **синглтон** у межах контейнера (кеш \`Map<Class<?>, Object>\`).
* Конструктор для створення — єдиний конструктор з \`@Inject\` (або єдиний публічний). Аргументи розв'язуються рекурсивно; інтерфейс шукається через \`bind\`.
* **Цикли**: \`A → B → A\` дає \`IllegalStateException("dependency cycle: A -> B -> A")\` (стек у \`LinkedHashSet\`).
* \`@Value("db.url") private String url;\` — ін'єкція в поле з \`app.properties\` **через \`VarHandle\`**, з перетворенням \`String\` → \`int\`/\`long\`/\`boolean\`/\`Duration\` за типом поля.
* Методи з \`@PostConstruct\` викликаються після ін'єкції **через \`MethodHandle\`** (\`lookup.unreflect(method)\`). ❓ Порівняйте швидкість 10 млн викликів через \`Method.invoke\`, через \`MethodHandle\` (збережений у \`static final\` полі) і напряму. Поясніть результати.
* \`@Timed\` на інтерфейсі сервісу: \`c.get(UserService.class)\` повертає **динамічний проксі** (\`Proxy.newProxyInstance\`), який вимірює час кожного виклику й друкує \`UserService.register took 3 ms\`. Винятки з цільового методу розгортаються з \`InvocationTargetException\`.
* ❓ Чому рефлексія створює проблеми для AOT-компіляції (GraalVM Native Image) і як фреймворки на кшталт Micronaut/Quarkus їх обходять?
`
    },
    {
      title: "Етап 4: Ресурси, завантажувачі класів, модулі (2 б.)",
      content: `
### ResourceBundle

* \`ValidationMessages.properties\` (англійська, за замовчуванням), \`ValidationMessages_uk.properties\`. Повідомлення з параметрами: \`range.out=має бути від {min} до {max}\` (\`MessageFormat\` або власна підстановка).
* \`Validator\` приймає \`Locale\`; для \`Locale.FRENCH\` (немає файлу) — ❓ яка послідовність пошуку bundle і що буде використано?
* Конфігурацію за замовчуванням читайте через \`getClass().getResourceAsStream("/app.properties")\`. ❓ Чим шлях з \`/\` на початку відрізняється від відносного? Чим \`Class.getResource\` відрізняється від \`ClassLoader.getResource\`?

### ServiceLoader

* \`interface ConstraintProvider { Class<? extends Annotation> annotation(); ConstraintCheck check(); }\`.
* Окремий JAR \`iban-plugin\` реєструє \`IbanConstraintProvider\` у \`META-INF/services/pl.mini.validation.ConstraintProvider\` (і через \`provides ... with ...\` у \`module-info\`). Додавши JAR до classpath/module-path, \`@Iban\` починає працювати **без змін** у коді валідатора.

### Ідентичність класів

* Завантажте клас \`iban-plugin\` двома різними \`URLClassLoader\` (з \`parent = null\` або платформним). ❓ Покажіть, що \`c1 == c2\` — \`false\`, \`c1.getName().equals(c2.getName())\` — \`true\`, а приведення об'єкта з одного завантажувача до класу з іншого дає \`ClassCastException\`. Закрийте завантажувачі й поясніть, коли клас може бути вивантажений.

### JPMS

* Оформіть три модулі. \`pl.mini.app\` **не** відкриває \`pl.mini.app.model\` — запустіть і покажіть \`InaccessibleObjectException\` при \`setAccessible\`. Виправте через \`opens pl.mini.app.model to pl.mini.validation, pl.mini.di;\`.
* ❓ Чим \`exports\` відрізняється від \`opens\`? Що таке \`open module\`? Чому глибока рефлексія в JDK-класи (\`String.value\`) заборонена без \`--add-opens\`?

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
