package pl.mini.calc.expr;

import pl.mini.calc.parse.ParseException;

public sealed interface Expr permits Num, Var, Neg, Bin, Call {

    /** Delegates to {@link pl.mini.calc.parse.Parser#parse(String)}. */
    static Expr parse(String input) throws ParseException {
        throw new UnsupportedOperationException("TODO");
    }
}
