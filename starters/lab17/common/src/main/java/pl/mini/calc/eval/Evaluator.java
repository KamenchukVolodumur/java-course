package pl.mini.calc.eval;

import pl.mini.calc.expr.Expr;

public final class Evaluator {
    private Evaluator() { }

    /**
     * Computes the value of the expression, taking variable values from env:
     * "2 * (x + 3) - sqrt(16)" with x = 4 -&gt; 10.0. An unknown variable -&gt; EvalException("unknown variable: y").
     * An exhaustive switch without default.
     */
    public static double eval(Expr e, Env env) {
        throw new UnsupportedOperationException("TODO");
    }
}
