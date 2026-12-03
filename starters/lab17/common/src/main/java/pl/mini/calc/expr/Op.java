package pl.mini.calc.expr;

public enum Op {
    ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3);

    private final String symbol;
    private final int precedence;

    Op(String symbol, int precedence) {
        this.symbol = symbol;
        this.precedence = precedence;
    }

    public String symbol() { return symbol; }

    public int precedence() { return precedence; }

    /** Only POW is right-associative: 2 ^ 3 ^ 2 = 2 ^ (3 ^ 2). */
    public boolean rightAssociative() { return this == POW; }

    /**
     * Applies the operation to two numbers: MUL.apply(3, 4) -&gt; 12.0, POW.apply(2, 10) -&gt; 1024.0.
     * Division by zero -&gt; EvalException("division by zero").
     */
    public double apply(double a, double b) {
        throw new UnsupportedOperationException("TODO");
    }
}
