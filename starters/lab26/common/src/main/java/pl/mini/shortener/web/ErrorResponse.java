package pl.mini.shortener.web;

public record ErrorResponse(String error, String message, String requestId) { }
