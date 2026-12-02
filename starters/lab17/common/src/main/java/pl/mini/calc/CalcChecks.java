package pl.mini.calc;

import pl.mini.calc.eval.Env;
import pl.mini.calc.eval.EvalException;
import pl.mini.calc.eval.Evaluator;
import pl.mini.calc.eval.Functions;
import pl.mini.calc.events.Calculator;
import pl.mini.calc.expr.Bin;
import pl.mini.calc.expr.Call;
import pl.mini.calc.expr.Expr;
import pl.mini.calc.expr.Neg;
import pl.mini.calc.expr.Num;
import pl.mini.calc.expr.Op;
import pl.mini.calc.expr.Printer;
import pl.mini.calc.expr.Simplifier;
import pl.mini.calc.expr.Var;
import pl.mini.calc.format.ResultFormatter;
import pl.mini.calc.parse.ParseException;

import java.util.Arrays;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Optional;

/**
 * The checks from the task, ready to run. Finish a stage, uncomment its STAGE block and run main:
 * every line prints OK, FAIL (with the expected and the actual value) or TODO.
 */
public class CalcChecks {

    public static void main(String[] args) {
        // ===== STAGE 1 =====
        // Var x = new Var("x"), a = new Var("a"), b = new Var("b"), c = new Var("c"), y = new Var("y");
        // check("print (x + 3) * 2", () -> Printer.print(new Bin(Op.MUL, new Bin(Op.ADD, x, new Num(3)), new Num(2))), "(x + 3) * 2");
        // check("print a - (b - c)", () -> Printer.print(new Bin(Op.SUB, a, new Bin(Op.SUB, b, c))), "a - (b - c)");
        // check("print a + b + c", () -> Printer.print(new Bin(Op.ADD, a, new Bin(Op.ADD, b, c))), "a + b + c");
        // check("print sqrt(16)", () -> Printer.print(new Call("sqrt", new Num(16))), "sqrt(16)");
        // check("simplify 2 + 3", () -> Simplifier.simplify(new Bin(Op.ADD, new Num(2), new Num(3))), new Num(5));
        // check("simplify y * 1 + 0", () -> Simplifier.simplify(new Bin(Op.ADD, new Bin(Op.MUL, y, new Num(1)), new Num(0))), y);
        // check("simplify x * 0", () -> Simplifier.simplify(new Bin(Op.MUL, x, new Num(0))), new Num(0));
        // check("simplify x - x", () -> Simplifier.simplify(new Bin(Op.SUB, x, x)), new Num(0));
        // check("simplify -(-x)", () -> Simplifier.simplify(new Neg(new Neg(x))), x);
        // check("simplify -(3)", () -> Simplifier.simplify(new Neg(new Num(3))), new Num(-3));
        // checkThrows("new Num(NaN)", IllegalArgumentException.class, null, () -> new Num(Double.NaN));
        // checkThrows("new Var(\"\")", IllegalArgumentException.class, null, () -> new Var(""));
        // checkThrows("new Neg(null)", NullPointerException.class, null, () -> new Neg(null));
        // checkThrows("DIV.apply(1, 0)", EvalException.class, "division by zero", () -> Op.DIV.apply(1, 0));

        // ===== STAGE 2 =====
        // check("2 * (x + 3) - sqrt(16), x = 4", () -> eval("2 * (x + 3) - sqrt(16)", Env.empty().with("x", 4)), 10.0);
        // check("2 ^ 3 ^ 2", () -> eval("2 ^ 3 ^ 2", Env.empty()), 512.0);
        // check("-x ^ 2, x = 3", () -> eval("-x ^ 2", Env.empty().with("x", 3)), -9.0);
        // checkThrows("2 * (3 + 4", ParseException.class, "expected ')' at position 10", () -> Expr.parse("2 * (3 + 4"));
        // checkThrows("2 +", ParseException.class, null, () -> Expr.parse("2 +"));
        // checkThrows("2 $ 3", ParseException.class, null, () -> Expr.parse("2 $ 3"));
        // checkThrows("y + 1, empty Env", EvalException.class, "unknown variable: y", () -> eval("y + 1", Env.empty()));
        // checkThrows("1 / (x - x), x = 1", EvalException.class, "division by zero", () -> eval("1 / (x - x)", Env.empty().with("x", 1)));
        // checkThrows("foo(1)", EvalException.class, "unknown function: foo", () -> eval("foo(1)", Env.empty()));
        // check("foo(1): the cause", () -> {
        //     try { eval("foo(1)", Env.empty()); return "no exception"; }
        //     catch (EvalException e) { return e.getCause() == null ? "no cause" : e.getCause().getClass().getSimpleName(); }
        // }, NoSuchElementException.class.getSimpleName());
        // check("Env.empty().lookup(\"x\")", () -> Env.empty().lookup("x"), Optional.empty());
        // check("with(\"x\", 2).lookup(\"x\")", () -> Env.empty().with("x", 2).lookup("x"), Optional.of(2.0));
        // check("Env is immutable", () -> { Env e = Env.empty(); e.with("x", 2); return e.lookup("x"); }, Optional.empty());
        // check("sumDefined([1.0, null, 2.5])", () -> Env.sumDefined(Arrays.asList(1.0, null, 2.5)), 3.5);

        // ===== STAGE 3 =====
        // check("compose sqrtabs(-16)", () -> { Functions.compose("sqrtabs", "abs", "sqrt"); return eval("sqrtabs(-16)", Env.empty()); }, 4.0);
        // check("register twice(3)", () -> { Functions.register("twice", v -> 2 * v); return eval("twice(3)", Env.empty()); }, 6.0);
        // check("ln(1)", () -> Functions.get("ln").applyAsDouble(1), 0.0);
        // check("a broken listener does not stop the others", () -> {
        //     StringBuilder got = new StringBuilder();
        //     try (Calculator calc = new Calculator()) {
        //         calc.subscribe(e -> { throw new IllegalStateException("broken listener"); });
        //         calc.subscribe(e -> got.append(e.input()).append('=').append(e.result()));
        //         calc.evaluate("2 + 2", Env.empty());
        //     }
        //     return got.toString();
        // }, "2 + 2=4.0");
        // check("precision fires a property change", () -> {
        //     StringBuilder got = new StringBuilder();
        //     try (Calculator calc = new Calculator()) {
        //         calc.addPropertyChangeListener(e -> got.append(e.getPropertyName()).append(' ')
        //                 .append(e.getOldValue()).append("->").append(e.getNewValue()));
        //         calc.setPrecision(calc.getPrecision() + 2);
        //         return got.toString().startsWith("precision ") ? "precision" : got.toString();
        //     }
        // }, "precision");

        // ===== STAGE 4 =====
        // ResultFormatter f = new ResultFormatter(3);
        // check("format en-US", () -> f.format(1234567.891, Locale.US), "1,234,567.891");
        // check("format de-DE", () -> f.format(1234567.891, Locale.GERMANY), "1.234.567,891");
        // check("format uk-UA", () -> f.format(1234567.891, Locale.forLanguageTag("uk-UA"))
        //         .replace(' ', ' ').replace(' ', ' '), "1 234 567,891");
        // check("formatMachine(1234567.891)", () -> f.formatMachine(1234567.891), "1234567.891");
        // check("formatMachine(4.0)", () -> f.formatMachine(4.0), "4");
        // check("withApostrophes", () -> f.withApostrophes(1234567.891), "1'234'567.89");
        // check("scientific", () -> f.scientific(1234567.891), "1.235E6");
        // check("percent(0.12)", () -> f.percent(0.12, Locale.US), "12%");
        // check("%s", () -> String.format("%s", new Num(3.5)), "3.5");
        // check("%#s", () -> String.format("%#s", new Num(3.5)), "Num[3.5]");
        // check("[%-8s]", () -> String.format("[%-8s]", new Num(3.5)), "[3.5     ]");
    }

    private static double eval(String input, Env env) throws ParseException {
        return Evaluator.eval(Expr.parse(input), env);
    }

    // ---------- helpers: given, do not change ----------

    interface Code<T> {
        T get() throws Exception;
    }

    static void check(String what, Code<?> actual, Object expected) {
        try {
            Object value = actual.get();
            report(Objects.deepEquals(value, expected), what, String.valueOf(expected), String.valueOf(value));
        } catch (UnsupportedOperationException e) {
            if (!"TODO".equals(e.getMessage())) throw e;
            System.out.println("TODO " + what);
        } catch (Exception e) {
            report(false, what, String.valueOf(expected), e.toString());
        }
    }

    /** message == null: any message is accepted. */
    static void checkThrows(String what, Class<? extends Exception> type, String message, Code<?> code) {
        String expected = type.getSimpleName() + (message == null ? "" : ": " + message);
        try {
            code.get();
            report(false, what, expected, "no exception");
        } catch (UnsupportedOperationException e) {
            if (!"TODO".equals(e.getMessage())) throw e;
            System.out.println("TODO " + what);
        } catch (Exception e) {
            boolean ok = type.isInstance(e) && (message == null || message.equals(e.getMessage()));
            report(ok, what, expected, e.toString());
        }
    }

    private static void report(boolean ok, String what, String expected, String actual) {
        if (ok) System.out.println("OK   " + what);
        else System.out.println("FAIL " + what + "\n     expected: " + expected + "\n     actual:   " + actual);
    }
}
