package pl.mini.calc.expr;

public record Bin(Op op, Expr left, Expr right) implements Expr {

    public Bin {
        // TODO (stage 1): Objects.requireNonNull
    }

    public Bin withLeft(Expr left) {
        throw new UnsupportedOperationException("TODO");
    }

    public Bin withRight(Expr right) {
        throw new UnsupportedOperationException("TODO");
    }
}
