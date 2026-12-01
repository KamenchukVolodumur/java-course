---
title: Lab 20: Reflection — a Validator, a DI Container and Localized Messages
description: Custom annotations with parameters, meta-annotations, repeatability and TYPE_USE, built-in annotations and StackWalker; reflection over classes and records, private fields, inherited members, generics at run time, MethodHandle and VarHandle, dynamic proxies; a mini dependency container with cycle detection; resources and ResourceBundle, ServiceLoader, class identity across class loaders and opening packages in JPMS.
---

## Before You Start

> [!NOTE]
> **Lectures:** 08.1 "Annotations", 08.2 "Reflection", 08.3 "Modules and Class Loaders" · **Time:** 3 h · **Points:** 10

In Lab 07 you wrote a mini-JUnit, a JSON serializer and plugins. Now come two other classic tasks that frameworks (Bean Validation, Spring, Guice) solve with reflection: **declarative validation** and **dependency injection**.

```text
validation/ (module pl.mini.validation)
└── pl/mini/validation/
    ├── constraints/   NotBlank, Range, Pattern, Patterns, Email, Size, Validated
    ├── Validator.java, Violation.java, ConstraintProvider.java
    └── ObjectDescriber.java
di/ (module pl.mini.di)
└── pl/mini/di/        Component, Inject, Value, PostConstruct, Timed, Container
app/ (module pl.mini.app)
└── pl/mini/app/       AppMain, model/, service/
    resources/         ValidationMessages*.properties, app.properties
iban-plugin/           a separate JAR with an additional @Iban constraint
```

You may start with a single Maven module and split it into modules in stage 4.

## A Quick Theory Recap

```java
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT})
@Repeatable(Patterns.class)
public @interface Pattern {
    String regexp();
    String message() default "{pattern.mismatch}";
}
```

```java
for (RecordComponent rc : type.getRecordComponents()) {
    Object value = rc.getAccessor().invoke(obj);
    Range r = rc.getAnnotation(Range.class);
}
Field f = type.getDeclaredField("secret");
f.setAccessible(true);                              // InaccessibleObjectException if the module does not open it
```

```java
VarHandle vh = MethodHandles.privateLookupIn(type, MethodHandles.lookup())
        .findVarHandle(type, "port", int.class);
vh.set(instance, 8080);
```

## Stage 1: Annotations (2 pts)

### Constraints

| Annotation | Parameters | Checks |
| --- | --- | --- |
| `@NotBlank` | `message` | the string is not `null` and not only whitespace |
| `@Range` | `long min() default Long.MIN_VALUE`, `long max() default Long.MAX_VALUE`, `message` | the number is within bounds |
| `@Size` | `int min() default 0`, `int max()`, `message` | string length / collection size |
| `@Pattern` | `String regexp()`, `message` | matches a regular expression; **repeatable** (`@Patterns` is the container) |
| `@Email` | — | a **composed** annotation: itself annotated with `@NotBlank` and `@Pattern(regexp = "...")` |
| `@Validated` | — | on a class; `@Inherited` and `@Documented` |

* All constraints are `@Retention(RUNTIME)`. `@Target` — `FIELD`, `RECORD_COMPONENT`, `PARAMETER` and **`TYPE_USE`** (so you can write `List<@NotBlank String> tags`).
* The default `message` is a key in curly braces (`"{range.out}"`), resolved through a `ResourceBundle` in stage 4.

❓ In `NOTES.md`:

* What happens if you forget `@Retention(RUNTIME)`? What is the default and where does the annotation "live" then?
* How does `@Target(TYPE_USE)` differ from `FIELD` for `@NotBlank String name`? Where else can a TYPE_USE annotation be placed (`new @NotBlank String()`, `throws`, casts)?
* Which types are allowed for annotation parameters and why are `Integer` or `List<String>` not allowed there?

### Built-in Annotations

* Mark the old method `Validator.check(Object)` as `@Deprecated(since = "2.0", forRemoval = true)` and show the compiler warning on a call; suppress it locally with `@SuppressWarnings("removal")`.
* The method `static <T> List<Violation> validateAll(T... objects)` — mark it `@SafeVarargs` and explain which warning it removes (heap pollution) and why the method must be `final`/`static`/`private`.
* The constraint handler interface `ConstraintCheck` is a `@FunctionalInterface`.

### Call-Site Information

* `Violation` contains an `origin` field — the class, method and line of code **from which** `validate` was called. Get it with `StackWalker.getInstance(RETAIN_CLASS_REFERENCE)` and `walk(s -> s.skip(...).findFirst())`, skipping the validator's own frames. ❓ Why is this better than `new Throwable().getStackTrace()`?

## Stage 2: Reflection — Validator and ObjectDescriber (3 pts)

### Validator

* `List<Violation> validate(Object obj)` for **classes** (all fields, including `private` and **inherited** ones — walk `getSuperclass()` up to `Object`) and for **records** (through `getRecordComponents()` and the accessor).
* Nested validation: a field whose type is annotated with `@Validated` is checked recursively; the violation path is `address.city`.
* TYPE_USE: for `List<@NotBlank String> tags`, get `field.getAnnotatedType()`, cast it to `AnnotatedParameterizedType`, take `getAnnotatedActualTypeArguments()[0]` and check every element. The path is `tags[2]`.
* Method parameters: `validateParameters(Method m, Object[] args)` for annotations on parameters (`m.getParameters()`, `getParameterAnnotations()`). ❓ Why are parameter names `arg0`, `arg1`, and how do you get the real ones (`-parameters`)?
* `record Violation(String path, String message, Object invalidValue, String origin)`.

### ObjectDescriber

`String describe(Class<?> type)` prints in the style of a Java declaration, with modifiers (`Modifier.toString`):

```text
public class pl.mini.app.service.UserRepository extends pl.mini.app.service.Repository<pl.mini.app.model.User, java.lang.Long>
    implements java.lang.AutoCloseable
  fields:
    private final java.util.Map<java.lang.Long, pl.mini.app.model.User> storage
  constructors:
    public UserRepository(pl.mini.app.service.Clock)
  methods:
    public java.util.Optional<pl.mini.app.model.User> findById(java.lang.Long)
    ...
```

* Generic types — via `getGenericSuperclass()`, `getGenericType()`, `getGenericReturnType()` (`ParameterizedType.getActualTypeArguments()`). ❓ Why are the actual arguments of `Repository<User, Long>` available at run time even though generics are erased? Can you find out `T` the same way for `new ArrayList<String>()`?
* Methods are sorted by name; synthetic and bridge methods are skipped (`isSynthetic`, `isBridge`) — ❓ explain where a bridge method comes from.

## Stage 3: A DI Container (3 pts)

```java
var c = new Container()
        .bind(Clock.class, SystemClock.class)
        .properties(Path.of("app.properties"))
        .scan(UserService.class, UserRepository.class, AuditLog.class);
UserService service = c.get(UserService.class);
```

* `@Component` marks classes managed by the container; each is a **singleton** within the container (a `Map<Class<?>, Object>` cache).
* The constructor used for creation is the only constructor with `@Inject` (or the only public one). Arguments are resolved recursively; an interface is looked up through `bind`.
* **Cycles**: `A → B → A` gives `IllegalStateException("dependency cycle: A -> B -> A")` (a stack in a `LinkedHashSet`).
* `@Value("db.url") private String url;` — field injection from `app.properties` **via a `VarHandle`**, converting `String` → `int`/`long`/`boolean`/`Duration` according to the field type.
* Methods with `@PostConstruct` are called after injection **via a `MethodHandle`** (`lookup.unreflect(method)`). ❓ Compare the speed of 10 million calls through `Method.invoke`, through a `MethodHandle` (stored in a `static final` field) and directly. Explain the results.
* `@Timed` on a service interface: `c.get(UserService.class)` returns a **dynamic proxy** (`Proxy.newProxyInstance`) that measures every call and prints `UserService.register took 3 ms`. Exceptions from the target method are unwrapped from `InvocationTargetException`.
* ❓ Why does reflection cause problems for AOT compilation (GraalVM Native Image) and how do frameworks like Micronaut/Quarkus get around them?

## Stage 4: Resources, Class Loaders, Modules (2 pts)

### ResourceBundle

* `ValidationMessages.properties` (English, the default), `ValidationMessages_uk.properties`. Messages with parameters: `range.out=must be between {min} and {max}` (`MessageFormat` or your own substitution).
* `Validator` takes a `Locale`; for `Locale.FRENCH` (no file) — ❓ what is the bundle lookup sequence and what will be used?
* Read the default configuration with `getClass().getResourceAsStream("/app.properties")`. ❓ How does a path starting with `/` differ from a relative one? How does `Class.getResource` differ from `ClassLoader.getResource`?

### ServiceLoader

* `interface ConstraintProvider { Class<? extends Annotation> annotation(); ConstraintCheck check(); }`.
* A separate JAR `iban-plugin` registers `IbanConstraintProvider` in `META-INF/services/pl.mini.validation.ConstraintProvider` (and via `provides ... with ...` in `module-info`). Once the JAR is added to the classpath/module path, `@Iban` starts working **without changes** to the validator code.

### Class Identity

* Load a class of `iban-plugin` with two different `URLClassLoader`s (with `parent = null` or the platform loader). ❓ Show that `c1 == c2` is `false`, `c1.getName().equals(c2.getName())` is `true`, and casting an object from one loader to the class from the other gives a `ClassCastException`. Close the loaders and explain when a class can be unloaded.

### JPMS

* Set up three modules. `pl.mini.app` does **not** open `pl.mini.app.model` — run it and show the `InaccessibleObjectException` on `setAccessible`. Fix it with `opens pl.mini.app.model to pl.mini.validation, pl.mini.di;`.
* ❓ How does `exports` differ from `opens`? What is an `open module`? Why is deep reflection into JDK classes (`String.value`) forbidden without `--add-opens`?

Commit, tag it `lab20` and push.
