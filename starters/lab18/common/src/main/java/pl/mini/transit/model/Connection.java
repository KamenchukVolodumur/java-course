package pl.mini.transit.model;

/** An edge of the graph: to the neighbouring stop {@code to} by {@code line}, {@code minutes} long. */
public record Connection(String to, String line, int minutes) { }
