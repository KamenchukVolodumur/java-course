---
title: Lab 20: Reflection — a Validator, a DI Container and Localized Messages
description: Custom annotations with parameters, meta-annotations, repeatability and TYPE_USE, built-in annotations and StackWalker; reflection over classes and records, private fields, inherited members, generics at run time, MethodHandle and VarHandle, dynamic proxies; a mini dependency container with cycle detection; resources and ResourceBundle, ServiceLoader, class identity across class loaders and opening packages in JPMS.
---

## Before You Start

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

## Stage 1: Annotations

### 1.1. Constraints

| Annotation | Parameters | Checks |
| --- | --- | --- |
| `@NotBlank` | `message` | the string is not `null` and not only whitespace |
| `@Range` | `long min() default Long.MIN_VALUE`, `long max() default Long.MAX_VALUE`, `message` | the number is within bounds |
| `@Size` | `int min() default 0`, `int max()`, `message` | a string length / a collection size |
| `@Pattern` | `String regexp()`, `message` | a regex match; **repeatable** (`@Patterns` is the container) |
| `@Email` | — | **composed**: itself annotated with `@NotBlank` and `@Pattern(regexp = "...")` |
| `@Validated` | — | on a class; `@Inherited` and `@Documented` |

* All constraints are `@Retention(RUNTIME)`.
* `@Target` — `FIELD`, `RECORD_COMPONENT`, `PARAMETER` and **`TYPE_USE`** (to write `List<@NotBlank String> tags`).
* The default `message` is a key in braces (`"{range.out}"`); in stage 4 it is resolved through a `ResourceBundle`.

**Reading:** [Annotations → Declaring an Annotation](#08-annotations/sec-1) · [Annotations → Annotation Parameters](#08-annotations/sec-2) · [Annotations → Meta-Annotations](#08-annotations/sec-3)

### 1.2. Built-in Annotations

| Where | What to do |
| --- | --- |
| the old `Validator.check(Object)` | `@Deprecated(since = "2.0", forRemoval = true)`; the call in the demo has a targeted `@SuppressWarnings("removal")` |
| `<T> List<Violation> validateAll(T... objects)` — validates several objects and returns all their violations in one list | `@SafeVarargs` |
| `ConstraintCheck` | `@FunctionalInterface` |

**Reading:** [Annotations → Built-in Annotations](#08-annotations/sec-5)

### 1.3. The Call Site

`Violation` has an `origin` field — the class, method and line **that called** `validate`. Get it with `StackWalker.getInstance(RETAIN_CLASS_REFERENCE)` and `walk(s -> s.skip(...).findFirst())`, skipping the validator's own frames.

**Reading:** [Annotations → Caller Information](#08-annotations/sec-6)

### Tests

Your own `AnnotationsTest`:

| Test | What to check |
| --- | --- |
| `retention()` | a `@Forgotten` annotation without `@Retention` on a field: `field.getAnnotation(Forgotten.class)` → `null` |
| `repeatable()` | a field with two `@Pattern`s: `getAnnotationsByType(Pattern.class)` returns 2, while `getAnnotation(Pattern.class)` returns `null` |
| `composed()` | `Email.class.getAnnotation(NotBlank.class)` is not `null` |
| `inherited()` | a subclass of a `@Validated` class is `@Validated` too |
| `origin()` | the violation's `origin` points at the test method |

## Stage 2: Reflection — Validator and ObjectDescriber

### 2.1. Validator

`List<Violation> validate(Object obj)` checks every stage 1 constraint on the object's fields and returns the list of violations; a valid object → an empty list. `record Violation(String path, String message, Object invalidValue, String origin)`: the path to the field (`age`, `address.city`, `tags[2]`), the message, the invalid value and the call site. For example, a `User` with `age = 200` and `@Range(min = 0, max = 150)` → one violation with `path = "age"` and `invalidValue = 200`. For now `message` is the key `"{range.out}"`; in stage 4 it becomes the text "must be between 0 and 150".

| What | How |
| --- | --- |
| **classes** | all fields, including `private` and **inherited** ones — walk `getSuperclass()` up to `Object` |
| **records** | `getRecordComponents()` and the accessor |
| nested validation | a field whose type is `@Validated` is checked recursively; the path is `address.city` |
| TYPE_USE | `List<@NotBlank String> tags`: `field.getAnnotatedType()` → `AnnotatedParameterizedType` → `getAnnotatedActualTypeArguments()[0]`; the path is `tags[2]` |
| method parameters | `validateParameters(Method m, Object[] args)` — checks the arguments `args` of a call to `m` against the annotations on its parameters; via `m.getParameters()`; the path is the parameter name |

To get the parameter name `email` rather than `arg0`, enable the `-parameters` compiler flag in `pom.xml` (`<parameters>true</parameters>` in `maven-compiler-plugin`).

**Reading:** [Reflection → Custom Annotations at Run Time](#08-reflection/sec-7) · [Reflection → Class Members](#08-reflection/sec-2-h1) · [Reflection → Fields and Private Members](#08-reflection/sec-3-h2)

### 2.2. ObjectDescriber

`String describe(Class<?> type)` returns a description of the class in the style of a Java declaration: the class header with its superclass and interfaces, then fields, constructors and methods with modifiers (`Modifier.toString`) and full types:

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

* Generic types — via `getGenericSuperclass()`, `getGenericType()`, `getGenericReturnType()` (`ParameterizedType.getActualTypeArguments()`).
* Methods are sorted by name.
* Synthetic and bridge methods are skipped (`isSynthetic`, `isBridge`).

**Reading:** [Reflection → Class Information](#08-reflection/sec-2-h0) · [Reflection → Generics and Reflection](#08-reflection/sec-6)

### Tests

| Test | What to check |
| --- | --- |
| `genericSuperclass()` | for `UserRepository` the `Repository` arguments are `User` and `Long`; for `new ArrayList<String>()` — only the type variable `E`; for an anonymous `new ArrayList<String>() {}` — `String` |
| `bridgeMethod()` | a `User implements Comparable<User>` class has a `compareTo(Object)` method with `isBridge() == true`; `describe` does not print it |
| `parameterNames()` | `getParameters()[0].getName()` of `register(String email, int age)` is `email` |

## Stage 3: A DI Container

```java
var c = new Container()
        .bind(Clock.class, SystemClock.class)
        .properties(Path.of("app.properties"))
        .scan(UserService.class, UserRepository.class, AuditLog.class);
UserService service = c.get(UserService.class);
```

### 3.1. Creating Objects

| Method | What it does |
| --- | --- |
| `<T> Container bind(Class<T> type, Class<? extends T> impl)` | remembers which implementation to create when the interface `type` is requested |
| `Container properties(Path file)` | loads the values for `@Value` from a `.properties` file |
| `Container scan(Class<?>... components)` | registers the classes the container will manage |
| `<T> T get(Class<T> type)` | returns a ready object of `type` with all its dependencies; an unknown type (neither registered nor bound) → `IllegalArgumentException` |

`bind`, `properties` and `scan` return `this`, so they can be chained.

* `@Component` marks the classes the container manages; each is a **singleton** within the container (a `Map<Class<?>, Object>` cache).
* The constructor is the only one with `@Inject` (or the only public one).
* Arguments are resolved recursively; an interface is looked up via `bind`.
* **Cycles**: `A → B → A` → `IllegalStateException("dependency cycle: A -> B -> A")` (the stack in a `LinkedHashSet`).

**Reading:** [Reflection → Constructors](#08-reflection/sec-3-h1) · [Reflection → Class Members](#08-reflection/sec-2-h1)

### 3.2. @Value and @PostConstruct

| Annotation | Mechanism | Requirements |
| --- | --- | --- |
| `@Value("db.url") private String url;` | `VarHandle` | the value from `app.properties`; `String` → `int`/`long`/`boolean`/`Duration` conversion by the field type |
| `@PostConstruct` | `MethodHandle` (`lookup.unreflect(method)`) | called after injection |

**Reading:** [Reflection → Fields and Private Members](#08-reflection/sec-3-h2) · [Reflection → Methods](#08-reflection/sec-3-h0)

### 3.3. @Timed — a Dynamic Proxy

`@Timed` on a service interface: `c.get(UserService.class)` returns a **dynamic proxy** (`Proxy.newProxyInstance`):

* it measures every call and prints `UserService.register took 3 ms`;
* exceptions from the target method are unwrapped from `InvocationTargetException` — the original exception propagates.

**Reading:** [Reflection → Dynamic Proxies](#08-reflection/sec-8)

### 3.4. ReflectionBench

A program with `main`: 10 million calls of one method in three ways, and a timing table:

```text
direct:                    12 ms
MethodHandle (static final): 15 ms
Method.invoke:             180 ms
```

Sum and print the result of every call so that the JIT cannot drop the loop.

**Reading:** [Reflection → Fast Access: MethodHandle and VarHandle](#08-reflection/sec-4)

## Stage 4: Resources, Class Loaders, Modules

### 4.1. ResourceBundle

* `ValidationMessages.properties` (English, the default) and `ValidationMessages_uk.properties`.
* Parameters in messages: `range.out=має бути від {min} до {max}` (`MessageFormat` or your own substitution).
* `Validator` takes a `Locale`. For `Locale.FRENCH` (no file) the messages must be English **regardless of the system language** — use `ResourceBundle.Control.getNoFallbackControl(FORMAT_DEFAULT)`.
* Read the default configuration via `getClass().getResourceAsStream("/app.properties")`.

**Reading:** [Modules and Class Loaders → Localized Resources](#08-modules-classloaders/sec-2) · [Modules and Class Loaders → Resources](#08-modules-classloaders/sec-1)

### 4.2. ServiceLoader

```java
interface ConstraintProvider {
    Class<? extends Annotation> annotation();
    ConstraintCheck check();
}
```

A separate `iban-plugin` JAR registers `IbanConstraintProvider`:

* in `META-INF/services/pl.mini.validation.ConstraintProvider`;
* and via `provides ... with ...` in `module-info`.

Once the JAR is on the classpath/module path, `@Iban` starts working **without changes** to the validator code.

**Reading:** [Modules and Class Loaders → A Plugin System on ServiceLoader](#08-modules-classloaders/sec-5)

### 4.3. Class Identity

Load a class from `iban-plugin` with two different `URLClassLoader`s (with `parent = null` or the platform loader) and check in a test:

| Check | Expected |
| --- | --- |
| `c1 == c2` | `false` |
| `c1.getName().equals(c2.getName())` | `true` |
| `c2.cast(c1.getDeclaredConstructor().newInstance())` | `ClassCastException` |

Close the loaders with try-with-resources.

**Reading:** [Modules and Class Loaders → Class Identity](#08-modules-classloaders/sec-3-h0) · [Modules and Class Loaders → Dynamic Class Loading](#08-modules-classloaders/sec-4)

### 4.4. JPMS

1. Set up three modules: `pl.mini.app`, `pl.mini.validation`, `pl.mini.di`.
2. `pl.mini.app` does **not** open `pl.mini.app.model` — run it and get an `InaccessibleObjectException` on `setAccessible`.
3. Fix it with `opens pl.mini.app.model to pl.mini.validation, pl.mini.di;`.

**Reading:** [Modules and Class Loaders → JPMS Modules](#08-modules-classloaders/sec-6) · [Reflection → Module- and Package-Level Reflection](#08-reflection/sec-5)

### Tests

| Test | What to check |
| --- | --- |
| `resourcePaths()` | `getClass().getResource("/app.properties")` — present; a relative `getResource("app.properties")` from a class in a package — `null`; `getClassLoader().getResource("app.properties")` — present |
| `frenchFallsBackToDefault()` | the messages for `Locale.FRENCH` equal the English ones |
| `ukrainianMessage()` | `@Range(min = 1, max = 5)` → `має бути від 1 до 5` |

Commit, tag it `lab20` and push.
