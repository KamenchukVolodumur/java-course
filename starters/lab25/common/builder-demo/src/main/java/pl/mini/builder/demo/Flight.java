package pl.mini.builder.demo;

import pl.mini.builder.GenerateBuilder;
import pl.mini.builder.Required;

import java.time.LocalDateTime;
import java.util.List;

@GenerateBuilder
public record Flight(@Required String number, @Required String from, @Required String to,
                     LocalDateTime departure, int seats, List<String> crew) { }
