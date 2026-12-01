package pl.mini.calc.events;

import pl.mini.calc.eval.Env;
import pl.mini.calc.parse.ParseException;

import java.beans.PropertyChangeListener;

/** The publisher: listeners in a CopyOnWriteArrayList; a failing listener does not stop delivery to the others. */
public class Calculator implements AutoCloseable {

    /** Returns a handle whose close() unsubscribes the listener. */
    public AutoCloseable subscribe(EvaluationListener listener) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Parses, evaluates and notifies the listeners (onEvaluated or onError, then rethrows). */
    public double evaluate(String input, Env env) throws ParseException {
        throw new UnsupportedOperationException("TODO");
    }

    public int getPrecision() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Fires a "precision" property change with the old and new values. */
    public void setPrecision(int precision) {
        throw new UnsupportedOperationException("TODO");
    }

    public void addPropertyChangeListener(PropertyChangeListener listener) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() {
        throw new UnsupportedOperationException("TODO");
    }
}
