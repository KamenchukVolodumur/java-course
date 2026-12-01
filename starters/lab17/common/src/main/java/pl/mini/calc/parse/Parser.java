package pl.mini.calc.parse;

import pl.mini.calc.expr.Expr;

/**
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
