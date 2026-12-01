package pl.mini.calc.expr;

public final class Printer {
    private Printer() { }

    /**
     * The minimal number of parentheses: Bin(MUL, Bin(ADD, x, 3), 2) -&gt; "(x + 3) * 2".
     * Whole numbers are printed without ".0" (3.0 -&gt; "3"), calls as "sqrt(16)", negation as "-x".
     */
    public static String print(Expr e) {
        throw new UnsupportedOperationException("TODO");
    }
}
