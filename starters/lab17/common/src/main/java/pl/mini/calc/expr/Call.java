package pl.mini.calc.expr;

public record Call(String function, Expr argument) implements Expr {

    public Call {
        // TODO (stage 1): Objects.requireNonNull
    }
}
