package pl.mini.calc.expr;

import java.util.Formattable;
import java.util.Formatter;

/** Stage 1: not finite -&gt; IllegalArgumentException. Stage 4: Formattable ("%s" -&gt; 3.5, "%#s" -&gt; Num[3.5]). */
public record Num(double value) implements Expr, Formattable {

    public Num {
        // TODO (stage 1): validation
    }

    public Num(int value) {
        this((double) value);
    }

    @Override
    public void formatTo(Formatter formatter, int flags, int width, int precision) {
        throw new UnsupportedOperationException("TODO");
    }
}
