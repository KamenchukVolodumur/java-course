package pl.mini.transit.model;

import java.util.List;

public record Line(String number, LineType type, List<String> stopIds) { }
