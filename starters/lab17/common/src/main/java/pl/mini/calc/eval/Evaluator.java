package pl.mini.calc.eval;

import pl.mini.calc.expr.Expr;

public final class Evaluator {
    private Evaluator() { }

    /** An exhaustive switch without default; an unknown variable -&gt; EvalException("unknown variable: y"). */
    public static double eval(Expr e, Env env) {
        throw new UnsupportedOperationException("TODO");
    }
}
