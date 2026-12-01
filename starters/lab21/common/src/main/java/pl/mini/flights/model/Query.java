package pl.mini.flights.model;

import java.time.LocalDate;

public record Query(String from, String to, LocalDate date) { }
