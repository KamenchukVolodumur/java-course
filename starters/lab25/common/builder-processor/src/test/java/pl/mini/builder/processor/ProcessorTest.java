package pl.mini.builder.processor;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class ProcessorTest {

    static final String FLIGHT = """
            package demo;

            import pl.mini.builder.GenerateBuilder;
            import pl.mini.builder.Required;
            import java.time.LocalDateTime;
            import java.util.List;

            @GenerateBuilder
            public record Flight(@Required String number, @Required String from, @Required String to,
                                 LocalDateTime departure, int seats, List<String> crew) { }
            """;

    /** Calls an instance method; "from" exists twice (the setter and the static factory), so parameter types are checked. */
    static Object call(Object target, String name, Object... args) throws Exception {
        for (Method m : target.getClass().getMethods())
            if (m.getName().equals(name) && m.getParameterCount() == args.length && !Modifier.isStatic(m.getModifiers())
                    && fits(m.getParameterTypes(), args)) {
                try { return m.invoke(target, args); } catch (InvocationTargetException e) { throw (Exception) e.getCause(); }
            }
        throw new NoSuchMethodException(name);
    }

    private static boolean fits(Class<?>[] types, Object[] args) {
        for (int i = 0; i < types.length; i++) {
            Class<?> t = types[i] == int.class ? Integer.class : types[i];
            if (args[i] != null && !t.isInstance(args[i])) return false;
        }
        return true;
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void generatesABuilderForARecord(@TempDir Path dir) throws Exception {
        var r = TestCompiler.compile(dir, new BuilderProcessor(), Map.of("demo/Flight.java", FLIGHT));
        assertTrue(r.success(), r.errors().toString());
        assertTrue(Files.exists(r.generated().resolve("demo/FlightBuilder.java")), "generated in the same package");
        assertTrue(r.generatedSource("demo/FlightBuilder.java").contains("java.util.List<java.lang.String>"), "generic types are kept");
        assertEquals(List.of(), r.warnings(), "the generated code compiles without warnings");

        Class<?> builderClass = r.loader().loadClass("demo.FlightBuilder");
        Object b = builderClass.getConstructor().newInstance();
        call(b, "number", "LO123");
        call(b, "from", "WAW");
        call(b, "to", "LIS");
        call(b, "seats", 180);
        call(b, "departure", LocalDateTime.of(2025, 7, 1, 10, 30));
        Object flight = call(b, "build");
        assertEquals("Flight[number=LO123, from=WAW, to=LIS, departure=2025-07-01T10:30, seats=180, crew=null]", flight.toString());

        Object copy = builderClass.getMethod("from", flight.getClass()).invoke(null, flight);
        call(copy, "seats", 200);
        assertEquals("Flight[number=LO123, from=WAW, to=LIS, departure=2025-07-01T10:30, seats=200, crew=null]", call(copy, "build").toString());
    }

    @Test
    @Tag("stage1")
    void requiredFieldsAreChecked(@TempDir Path dir) throws Exception {
        var r = TestCompiler.compile(dir, new BuilderProcessor(), Map.of("demo/Flight.java", FLIGHT));
        Object b = r.loader().loadClass("demo.FlightBuilder").getConstructor().newInstance();
        call(b, "from", "WAW");
        call(b, "to", "LIS");
        IllegalStateException e = assertThrows(IllegalStateException.class, () -> call(b, "build"));
        assertEquals("number is required", e.getMessage());
    }

    @Test
    @Tag("stage1")
    void worksForClassesWithAMatchingConstructor(@TempDir Path dir) throws Exception {
        var r = TestCompiler.compile(dir, new BuilderProcessor(), Map.of("demo/Gate.java", """
                package demo;

                @pl.mini.builder.GenerateBuilder
                public class Gate {
                    private final String id;
                    private final int capacity;

                    public Gate(String id, int capacity) { this.id = id; this.capacity = capacity; }

                    @Override public String toString() { return id + "/" + capacity; }
                }
                """));
        assertTrue(r.success(), r.errors().toString());
        Object b = r.loader().loadClass("demo.GateBuilder").getConstructor().newInstance();
        call(b, "id", "A1");
        call(b, "capacity", 120);
        assertEquals("A1/120", call(b, "build").toString());
    }

    @Test
    @Tag("stage1")
    void compileErrorsPointAtTheProblem(@TempDir Path dir) throws Exception {
        var primitive = TestCompiler.compile(dir.resolve("a"), new BuilderProcessor(), Map.of("demo/P.java", """
                package demo;

                @pl.mini.builder.GenerateBuilder
                public record P(String name,
                                @pl.mini.builder.Required int age) { }
                """));
        assertFalse(primitive.success());
        assertTrue(primitive.errors().stream().anyMatch(e -> e.startsWith("5: ")), "the error points at the field: " + primitive.errors());

        var noCtor = TestCompiler.compile(dir.resolve("b"), new BuilderProcessor(), Map.of("demo/C.java", """
                package demo;

                @pl.mini.builder.GenerateBuilder
                public class C {
                    private final String a;
                    private final int b;

                    public C(String a) { this.a = a; this.b = 0; }
                }
                """));
        assertFalse(noCtor.success(), "a class without a constructor taking all fields is an error");

        var nested = TestCompiler.compile(dir.resolve("c"), new BuilderProcessor(), Map.of("demo/Outer.java", """
                package demo;

                public class Outer {
                    @pl.mini.builder.GenerateBuilder
                    public record Inner(String x) { }
                }
                """));
        assertFalse(nested.success(), "a nested class is an error");
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void immutableClassPasses(@TempDir Path dir) throws Exception {
        var r = TestCompiler.compile(dir, new ImmutableChecker(), Map.of(
                "demo/Money.java", """
                        package demo;

                        @pl.mini.builder.Immutable
                        public record Money(long cents, String currency) { }
                        """,
                "demo/Ticket.java", """
                        package demo;

                        import java.time.LocalDate;

                        @pl.mini.builder.Immutable
                        public final class Ticket {
                            private final String id;
                            private final int seat;
                            private final Integer row;
                            private final LocalDate date;
                            private final Money price;
                            private final java.time.DayOfWeek day;

                            public Ticket(String id, int seat, Integer row, LocalDate date, Money price, java.time.DayOfWeek day) {
                                this.id = id; this.seat = seat; this.row = row; this.date = date; this.price = price; this.day = day;
                            }
                        }
                        """));
        assertTrue(r.success(), r.errors().toString());
        assertEquals(List.of(), r.warnings());
    }

    @Test
    @Tag("stage2")
    void violationsAreReportedOnTheField(@TempDir Path dir) throws Exception {
        var r = TestCompiler.compile(dir, new ImmutableChecker(), Map.of("demo/Bad.java", """
                package demo;

                import java.util.Date;
                import java.util.List;

                @pl.mini.builder.Immutable
                public final class Bad {
                    public int x;
                    private final Date created = new Date();
                    private final int[] scores = {};
                    private final List<String> tags = List.of();
                }
                """));
        assertFalse(r.success());
        List<String> errors = r.errors();
        assertTrue(errors.stream().anyMatch(e -> e.startsWith("8: ")), "public int x: " + errors);
        assertTrue(errors.stream().anyMatch(e -> e.startsWith("9: ")), "Date: " + errors);
        assertTrue(errors.stream().anyMatch(e -> e.startsWith("10: ")), "array: " + errors);
        assertTrue(r.warnings().stream().anyMatch(w -> w.startsWith("11: ")), "List is a warning: " + r.warnings());
        assertTrue(errors.stream().noneMatch(e -> e.startsWith("11: ")), "List is not an error");

        var notFinal = TestCompiler.compile(dir.resolve("nf"), new ImmutableChecker(), Map.of("demo/Open.java", """
                package demo;

                @pl.mini.builder.Immutable
                public class Open {
                    private final String name = "x";
                }
                """));
        assertFalse(notFinal.success(), "the class must be final");
    }
}
