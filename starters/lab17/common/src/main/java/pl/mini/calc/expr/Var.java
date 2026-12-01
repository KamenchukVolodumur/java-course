package pl.mini.calc.expr;

/** The name is a non-empty identifier (a letter, then letters/digits/_); null -&gt; NullPointerException. */
public record Var(String name) implements Expr {

    public Var {
        // TODO (stage 1): validation
    }
}
