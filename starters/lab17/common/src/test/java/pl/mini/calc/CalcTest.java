package pl.mini.calc;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import pl.mini.calc.eval.Env;
import pl.mini.calc.eval.EvalException;
import pl.mini.calc.eval.Evaluator;
import pl.mini.calc.eval.Functions;
import pl.mini.calc.events.Calculator;
import pl.mini.calc.events.EvaluationEvent;
import pl.mini.calc.events.EvaluationListener;
import pl.mini.calc.expr.*;
import pl.mini.calc.format.ResultFormatter;
import pl.mini.calc.io.HistoryLog;
import pl.mini.calc.parse.ParseException;

import java.beans.PropertyChangeEvent;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;

class CalcTest {

    private static final Var X = new Var("x");

    private static double eval(String input, Env env) throws ParseException {
        return Evaluator.eval(Expr.parse(input), env);
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void recordsValidateTheirComponents() {
        assertThrows(IllegalArgumentException.class, () -> new Num(Double.NaN));
        assertThrows(IllegalArgumentException.class, () -> new Num(Double.POSITIVE_INFINITY));
        assertThrows(IllegalArgumentException.class, () -> new Var(""));
        assertThrows(IllegalArgumentException.class, () -> new Var("2x"));
        assertThrows(NullPointerException.class, () -> new Var(null));
        assertThrows(NullPointerException.class, () -> new Bin(Op.ADD, null, X));
        assertThrows(NullPointerException.class, () -> new Neg(null));
        assertEquals(new Num(2.0), new Num(2));
    }

    @Test
    @Tag("stage1")
    void withersAndOps() {
        Bin b = new Bin(Op.ADD, X, new Num(1));
        assertEquals(new Bin(Op.ADD, new Num(5), new Num(1)), b.withLeft(new Num(5)));
        assertEquals(new Bin(Op.ADD, X, X), b.withRight(X));
        assertEquals(8.0, Op.POW.apply(2, 3));
        EvalException e = assertThrows(EvalException.class, () -> Op.DIV.apply(1, 0));
        assertEquals("division by zero", e.getMessage());
    }

    @Test
    @Tag("stage1")
    void printerUsesMinimalParentheses() {
        Var a = new Var("a"), b = new Var("b"), c = new Var("c");
        assertEquals("(x + 3) * 2", Printer.print(new Bin(Op.MUL, new Bin(Op.ADD, X, new Num(3)), new Num(2))));
        assertEquals("a - (b - c)", Printer.print(new Bin(Op.SUB, a, new Bin(Op.SUB, b, c))));
        assertEquals("a - b - c", Printer.print(new Bin(Op.SUB, new Bin(Op.SUB, a, b), c)));
        assertEquals("a + b + c", Printer.print(new Bin(Op.ADD, a, new Bin(Op.ADD, b, c))));
        assertEquals("2 ^ 3 ^ 2", Printer.print(new Bin(Op.POW, new Num(2), new Bin(Op.POW, new Num(3), new Num(2)))));
        assertEquals("(2 ^ 3) ^ 2", Printer.print(new Bin(Op.POW, new Bin(Op.POW, new Num(2), new Num(3)), new Num(2))));
        assertEquals("sqrt(16) + 2.5", Printer.print(new Bin(Op.ADD, new Call("sqrt", new Num(16)), new Num(2.5))));
        assertEquals("-x", Printer.print(new Neg(X)));
    }

    @Test
    @Tag("stage1")
    void simplifier() {
        Var y = new Var("y");
        assertEquals(new Num(5), Simplifier.simplify(new Bin(Op.ADD, new Num(2), new Num(3))));
        assertEquals(y, Simplifier.simplify(new Bin(Op.ADD, new Bin(Op.MUL, y, new Num(1)), new Num(0))));
        assertEquals(new Num(0), Simplifier.simplify(new Bin(Op.MUL, new Num(0), X)));
        assertEquals(new Num(0), Simplifier.simplify(new Bin(Op.SUB, X, X)));
        assertEquals(X, Simplifier.simplify(new Bin(Op.POW, X, new Num(1))));
        assertEquals(X, Simplifier.simplify(new Bin(Op.DIV, X, new Num(1))));
        assertEquals(X, Simplifier.simplify(new Neg(new Neg(X))));
        assertEquals(new Num(-4), Simplifier.simplify(new Neg(new Num(4))));
        assertEquals(new Bin(Op.MUL, X, new Num(5)),
                Simplifier.simplify(new Bin(Op.MUL, new Bin(Op.ADD, X, new Num(0)), new Bin(Op.ADD, new Num(2), new Num(3)))));
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void parserCheckTable() throws ParseException {
        assertEquals(10.0, eval("2 * (x + 3) - sqrt(16)", Env.empty().with("x", 4)));
        assertEquals(512.0, eval("2 ^ 3 ^ 2", Env.empty()));
        assertEquals(-9.0, eval("-x ^ 2", Env.empty().with("x", 3)));
        assertEquals(-1.0, eval("1 - 2", Env.empty()));
        assertEquals(1.5, eval("3/2", Env.empty()));
    }

    @Test
    @Tag("stage2")
    void parserBuildsTheRightTree() throws ParseException {
        assertEquals(new Bin(Op.SUB, new Bin(Op.SUB, new Num(1), new Num(2)), new Num(3)), Expr.parse("1 - 2 - 3"));
        assertEquals(new Neg(new Bin(Op.POW, X, new Num(2))), Expr.parse("-x ^ 2"));
    }

    @Test
    @Tag("stage2")
    void errors() {
        ParseException p = assertThrows(ParseException.class, () -> Expr.parse("2 * (3 + 4"));
        assertEquals("expected ')' at position 10", p.getMessage());
        assertEquals(10, p.position());
        assertThrows(ParseException.class, () -> Expr.parse("2 +"));
        assertThrows(ParseException.class, () -> Expr.parse("2 $ 3"));
        EvalException u = assertThrows(EvalException.class, () -> eval("y + 1", Env.empty()));
        assertEquals("unknown variable: y", u.getMessage());
        EvalException d = assertThrows(EvalException.class, () -> eval("1 / (x - x)", Env.empty().with("x", 1)));
        assertEquals("division by zero", d.getMessage());
        EvalException f = assertThrows(EvalException.class, () -> eval("foo(1)", Env.empty()));
        assertEquals("unknown function: foo", f.getMessage());
        assertInstanceOf(NoSuchElementException.class, f.getCause());
    }

    @Test
    @Tag("stage2")
    void envIsImmutable() {
        Env empty = Env.empty();
        Env withX = empty.with("x", 2);
        assertTrue(empty.lookup("x").isEmpty());
        assertEquals(2.0, withX.lookup("x").orElseThrow());
        assertEquals(2.0, withX.lookupDouble("x").getAsDouble());
        assertTrue(withX.lookupDouble("y").isEmpty());
        assertEquals(3.5, Env.sumDefined(Arrays.asList(1.0, null, 2.5)));
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void functionsComposition() throws ParseException {
        Functions.compose("sqrtabs", "abs", "sqrt");
        assertEquals(4.0, eval("sqrtabs(-16)", Env.empty()));
        Functions.register("twice", v -> 2 * v);
        assertEquals(6.0, eval("twice(3)", Env.empty()));
        assertEquals(0.0, Functions.get("ln").applyAsDouble(1));
    }

    @Test
    @Tag("stage3")
    void listenersAreIsolatedAndUnsubscribable() throws Exception {
        List<String> got = new ArrayList<>();
        try (Calculator calc = new Calculator()) {
            calc.subscribe(e -> { throw new IllegalStateException("broken listener"); });
            AutoCloseable handle = calc.subscribe(new EvaluationListener() {
                @Override public void onEvaluated(EvaluationEvent e) { got.add(e.input() + "=" + e.result()); }
                @Override public void onError(String input, Exception ex) { got.add("error " + input); }
            });
            assertEquals(4.0, calc.evaluate("2 + 2", Env.empty()));
            assertThrows(EvalException.class, () -> calc.evaluate("y", Env.empty()));
            handle.close();
            calc.evaluate("1 + 1", Env.empty());
        }
        assertEquals(List.of("2 + 2=4.0", "error y"), got);
    }

    @Test
    @Tag("stage3")
    void precisionIsABoundProperty() {
        List<PropertyChangeEvent> events = new ArrayList<>();
        try (Calculator calc = new Calculator()) {
            calc.addPropertyChangeListener(events::add);
            int old = calc.getPrecision();
            calc.setPrecision(old + 2);
            assertEquals(old + 2, calc.getPrecision());
            assertEquals(1, events.size());
            assertEquals("precision", events.get(0).getPropertyName());
            assertEquals(old, events.get(0).getOldValue());
            assertEquals(old + 2, events.get(0).getNewValue());
        }
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void historyLog(@TempDir Path dir) throws Exception {
        Path file = dir.resolve("history.log");
        HistoryLog log = new HistoryLog(file);
        log.write("2 + 2", 4);
        log.write("1 / 4", 0.25);
        log.close();
        log.close();
        assertThrows(IllegalStateException.class, () -> log.write("x", 1));
        List<String> lines = Files.readAllLines(file);
        assertEquals(2, lines.size());
        assertTrue(lines.get(0).matches("\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d \\| 2 \\+ 2 = 4"), lines.get(0));
        assertTrue(lines.get(1).endsWith(" | 1 / 4 = 0.25"), lines.get(1));
        try (HistoryLog again = new HistoryLog(file)) {
            again.write("3", 3);
        }
        assertEquals(3, Files.readAllLines(file).size(), "append mode");
    }

    @Test
    @Tag("stage4")
    void localeAwareFormatting() {
        ResultFormatter f = new ResultFormatter(3);
        assertEquals("1,234,567.891", f.format(1234567.891, Locale.US));
        assertEquals("1.234.567,891", f.format(1234567.891, Locale.GERMANY));
        String uk = f.format(1234567.891, Locale.forLanguageTag("uk-UA")).replace('\u00A0', ' ').replace('\u202F', ' ');
        assertEquals("1 234 567,891", uk);
        assertEquals("1234567.891", f.formatMachine(1234567.891));
        assertEquals("4", f.formatMachine(4.0));
        assertEquals("1'234'567.89", f.withApostrophes(1234567.891));
        assertEquals("1.235E6", f.scientific(1234567.891));
        assertEquals("25%", f.percent(0.25, Locale.US));
    }

    @Test
    @Tag("stage4")
    void numIsFormattable() {
        assertEquals("3.5", String.format("%s", new Num(3.5)));
        assertEquals("Num[3.5]", String.format("%#s", new Num(3.5)));
        assertEquals("3.5     |", String.format("%-8s|", new Num(3.5)));
        assertEquals("     3.5", String.format("%8s", new Num(3.5)));
    }
}
