package pl.mini.calc.events;

import java.time.Duration;

public record EvaluationEvent(String input, double result, Duration elapsed) { }
