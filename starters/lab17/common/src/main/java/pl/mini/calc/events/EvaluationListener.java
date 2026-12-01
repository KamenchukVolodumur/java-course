package pl.mini.calc.events;

public interface EvaluationListener {

    void onEvaluated(EvaluationEvent e);

    default void onError(String input, Exception ex) { }
}
