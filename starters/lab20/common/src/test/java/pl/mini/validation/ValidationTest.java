package pl.mini.validation;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import pl.mini.validation.constraints.*;

import java.lang.annotation.Inherited;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.reflect.Method;
import java.util.*;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class ValidationTest {

    @Validated
    static class Address {
        @NotBlank
        private String city;

        Address(String city) { this.city = city; }
    }

    static class Person {
        @NotBlank
        private String name;
        @Range(min = 0, max = 150)
        private int age;
        @Email
        private String email;
        private List<@NotBlank String> tags;
        private Address address;

        Person(String name, int age, String email, List<String> tags, Address address) {
            this.name = name; this.age = age; this.email = email; this.tags = tags; this.address = address;
        }
    }

    static class Employee extends Person {
        @Size(min = 2, max = 5)
        private String code;
        @Pattern(regexp = "[A-Z].*")
        @Pattern(regexp = ".*\\d")
        private String badge;

        Employee(String code, String badge) {
            super("Ann", 30, "ann@example.com", List.of(), new Address("Kyiv"));
            this.code = code; this.badge = badge;
        }
    }

    record Point(@Range(min = 0) int x, @Range(min = 0) int y) { }

    static class Good {
        @NotBlank
        String name = "ok";
    }

    private static Validator en() {
        return new Validator(Locale.ENGLISH);
    }

    private static Map<String, String> byPath(List<Violation> vs) {
        return vs.stream().collect(Collectors.toMap(Violation::path, Violation::message, (a, b) -> a + " | " + b, TreeMap::new));
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void constraintsAreVisibleAtRunTime() {
        for (Class<?> a : List.of(NotBlank.class, Range.class, Size.class, Pattern.class, Patterns.class, Email.class, Validated.class)) {
            Retention r = a.getAnnotation(Retention.class);
            assertNotNull(r, a.getSimpleName() + " has no @Retention");
            assertEquals(RetentionPolicy.RUNTIME, r.value(), a.getSimpleName());
        }
        assertTrue(Validated.class.isAnnotationPresent(Inherited.class));
    }

    @Test
    @Tag("stage1")
    void emailIsComposed() {
        assertTrue(Email.class.isAnnotationPresent(NotBlank.class));
        assertEquals(1, Email.class.getAnnotationsByType(Pattern.class).length);
        assertEquals("{email.invalid}", Email.class.getAnnotationsByType(Pattern.class)[0].message());
    }

    @Test
    @Tag("stage1")
    void builtInAnnotations() throws Exception {
        Method check = Validator.class.getMethod("check", Object.class);
        Deprecated d = check.getAnnotation(Deprecated.class);
        assertNotNull(d);
        assertTrue(d.forRemoval());
        assertEquals("2.0", d.since());
        assertTrue(Validator.class.getMethod("validateAll", Object[].class).isAnnotationPresent(SafeVarargs.class));
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void validObjectHasNoViolations() {
        assertEquals(List.of(), en().validate(new Good()));
        assertEquals(List.of(), en().validate(new Person("Ann", 30, "ann@example.com", List.of("a"), new Address("Kyiv"))));
    }

    @Test
    @Tag("stage2")
    void classFieldsNestedAndTypeUse() {
        Person p = new Person(" ", 200, "not-an-email", List.of("a", "b", "  "), new Address(""));
        Map<String, String> v = byPath(en().validate(p));
        assertEquals(Set.of("name", "age", "email", "tags[2]", "address.city"), v.keySet());
        assertEquals("must not be blank", v.get("name"));
        assertEquals("must be between 0 and 150", v.get("age"));
        assertEquals("must be a valid email address", v.get("email"));
        assertEquals("must not be blank", v.get("address.city"));
    }

    @Test
    @Tag("stage2")
    void inheritedFieldsAndRepeatedPatterns() {
        Map<String, String> v = byPath(en().validate(new Employee("X", "abc")));
        assertEquals(Set.of("code", "badge"), v.keySet());
        assertEquals("size must be between 2 and 5", v.get("code"));
        assertEquals(2, v.get("badge").split(" \\| ").length, "both @Pattern annotations fail");
        Map<String, String> e = byPath(en().validate(new Employee("AB", "abc") {
        }));
        assertTrue(e.containsKey("badge"));
    }

    @Test
    @Tag("stage2")
    void recordsAndInvalidValueAndOrigin() {
        List<Violation> vs = en().validate(new Point(-1, 5));
        assertEquals(1, vs.size());
        Violation v = vs.get(0);
        assertEquals("x", v.path());
        assertEquals(-1, v.invalidValue());
        assertNotNull(v.origin());
        assertTrue(v.origin().contains("ValidationTest"), "origin must point at the caller: " + v.origin());
    }

    static class Service {
        public void register(@NotBlank String login, @Range(min = 18) int age) { }
    }

    @Test
    @Tag("stage2")
    void methodParameters() throws Exception {
        Method m = Service.class.getMethod("register", String.class, int.class);
        List<Violation> vs = en().validateParameters(m, new Object[]{"", 16});
        assertEquals(List.of(m.getParameters()[0].getName(), m.getParameters()[1].getName()),
                vs.stream().map(Violation::path).toList());
        assertEquals(List.of(), en().validateParameters(m, new Object[]{"ann", 18}));
    }

    @Test
    @Tag("stage2")
    void validateAll() {
        assertEquals(2, en().validateAll(new Point(-1, 0), new Good(), new Point(0, -1)).size());
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void messagesAreLocalized() {
        Validator uk = new Validator(Locale.forLanguageTag("uk"));
        Map<String, String> v = byPath(uk.validate(new Person("", 200, "ann@example.com", List.of(), new Address("Kyiv"))));
        assertEquals("не може бути порожнім", v.get("name"));
        assertEquals("має бути від 0 до 150", v.get("age"));
    }

    @Test
    @Tag("stage4")
    void serviceLoaderAddsConstraints() {
        Map<String, String> v = byPath(en().validate(new EvenProvider.Box(3)));
        assertEquals(Map.of("n", "must be even"), v);
        assertEquals(List.of(), en().validate(new EvenProvider.Box(4)));
    }
}
