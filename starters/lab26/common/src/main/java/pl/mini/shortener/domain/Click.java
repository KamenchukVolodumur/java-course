package pl.mini.shortener.domain;

import java.time.Instant;

public record Click(String code, Instant at, String referrer) { }
