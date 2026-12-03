package pl.mini.calc.parse;

import pl.mini.calc.expr.Expr;

/**
 * Turns a string into an expression tree: "2 * (x + 3)" -&gt; Bin(MUL, Num(2), Bin(ADD, Var(x), Num(3))).
 * Spaces do not matter. A syntax error -&gt; ParseException with the position:
 * "2 * (3 + 4" -&gt; "expected ')' at position 10".
 * Recursive descent:
 * expr := term (('+'|'-') term)*, term := unary (('*'|'/') unary)*, unary := '-' unary | power,
 * power := primary ('^' unary)?, primary := number | identifier | identifier '(' expr ')' | '(' expr ')'.
 */
public final class Parser {
    private Parser() { }

    public static Expr parse(String input) throws ParseException {
        throw new UnsupportedOperationException("TODO");
    }
}
