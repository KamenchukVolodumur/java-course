package pl.mini.calc.expr;

public final class Simplifier {
    private Simplifier() { }

    /**
     * Returns a new expression equivalent to e but simpler: simplifies the operands first, then applies
     * the rules from the task's table to the node itself ("y * 1 + 0" -&gt; "y", "2 + 3" -&gt; "5").
     * Recursively, with nested record patterns and when.
     */
    public static Expr simplify(Expr e) {
        throw new UnsupportedOperationException("TODO");
    }
}
