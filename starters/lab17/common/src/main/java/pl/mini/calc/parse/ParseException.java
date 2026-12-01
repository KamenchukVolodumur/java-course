package pl.mini.calc.parse;

/** Checked, with the position (0-based) where the problem was found. */
public class ParseException extends Exception {

    private final int position;

    /** new ParseException("expected ')'", 10).getMessage() -&gt; "expected ')' at position 10". */
    public ParseException(String message, int position) {
        super(message + " at position " + position);
        this.position = position;
    }

    public int position() {
        return position;
    }
}
