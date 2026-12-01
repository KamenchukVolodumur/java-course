package pl.mini.transit.model;

import java.time.LocalTime;

public record Departure(String line, String stopId, LocalTime time) { }
