package pl.mini.flights.model;

import java.math.BigDecimal;

public record Offer(String provider, String flight, BigDecimal price, Currency currency, int seats) { }
