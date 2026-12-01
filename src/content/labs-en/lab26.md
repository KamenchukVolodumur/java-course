---
title: Lab 26: A Link Shortener Service — from SOLID and Tests to JDBC, REST and Docker
description: An end-to-end project: a layered architecture following SOLID, Strategy, Factory, Decorator, Observer and Builder; JUnit 5 and AssertJ unit tests, Mockito with ArgumentCaptor and spy, JaCoCo coverage; a JDBC repository with transactions, batch inserts, JOIN and GROUP BY and SQL injection protection; a REST API on the built-in HttpServer with Jackson, status codes and an error format, HttpClient with retries; SLF4J logging with MDC; a multi-stage Dockerfile and Docker Compose with PostgreSQL.
---

## Before You Start

> [!NOTE]
> **Lectures:** 14.1 "Testing with JUnit 5", 14.2 "SOLID and Design Patterns", 14.3 "Patterns in Practice", 14.4 "HTTP, REST and JSON", 14.5 "Databases and JDBC", 14.6 "Logging and Mockito", 14.7 "Docker" · **Time:** 3 h · **Points:** 10

Labs 10–12 built a banking module step by step. This one is a standalone capstone: you write from scratch a small but complete link shortener service (like bit.ly) and apply **everything** from the "Extras" chapter together.

```text
POST /api/links            {"url": "https://example.com/very/long", "alias": "promo", "ttlDays": 7}
                           → 201 Created, Location: /promo, {"code": "promo", "shortUrl": "http://localhost:8080/promo", ...}
GET  /promo                → 302 Found, Location: https://example.com/very/long
GET  /api/links/promo/stats → 200 {"code": "promo", "clicks": 42, "lastWeek": [...]}
DELETE /api/links/promo    → 204
```

```text
src/main/java/pl/mini/shortener/
├── App.java                  ← wiring dependencies by hand (the composition root)
├── domain/      ShortLink, Click, ShortenRequest, LinkExpiredException, ...
├── service/     LinkService, CodeGenerator (+ implementations), CodeGenerators, ClickListener, StatsListener
├── repository/  LinkReader, LinkWriter, ClickRepository, InMemory*, Jdbc*, CachingLinkReader
├── web/         HttpApi, JsonMapper, ErrorResponse, RequestIdFilter
└── config/      AppConfig
```

### Rules

* Layer dependencies point inward only: `web → service → domain`; `repository` implements interfaces declared for the service. `domain` knows nothing about JDBC or HTTP.
* No DI/web frameworks (Spring, etc.). Allowed: JUnit 5, AssertJ, Mockito, Jackson, SLF4J + Logback, HikariCP, H2/PostgreSQL drivers, Testcontainers.
* Configuration comes from environment variables with sensible defaults.

## A Quick Theory Recap

```java
@ParameterizedTest
@CsvSource({ "0, 0", "61, z", "62, 10", "3843, zz" })     // alphabet 0-9A-Za-z
void encodes_number_in_base62(long n, String expected) {
    assertThat(Base62.encode(n)).isEqualTo(expected);
}
```

```java
when(reader.findByCode("promo")).thenReturn(Optional.of(link));
service.resolve("promo");
verify(clicks).record(captor.capture());
assertThat(captor.getValue().referrer()).isEqualTo("google.com");
```

```java
try (PreparedStatement ps = c.prepareStatement("SELECT * FROM links WHERE code = ?")) {
    ps.setString(1, code);                        // no string concatenation
}
```

## Stage 1: Domain, SOLID and Patterns (2 pts)

* `ShortLink` is a record (`id`, `code`, `url`, `createdAt`, `expiresAt`, `clicks`); `boolean isExpired(Clock clock)`. Time always comes from an injected `Clock` — ❓ why not `LocalDateTime.now()`?
* `ShortenRequest` — a **Builder** with a required `url` and optional `alias`, `ttl`, `owner`. Validation: a URL with `http`/`https` (via `URI`), `alias` matches `[A-Za-z0-9_-]{3,32}`.
* **Strategy** `CodeGenerator`: `RandomCodeGenerator` (7 base62 characters, `SecureRandom`), `SequentialCodeGenerator` (a counter → base62), `HashCodeGenerator` (the first characters of the SHA-256 of the URL). A **Factory** `CodeGenerators.fromConfig(String name)`.
* **ISP**: instead of one "fat" repository — `LinkReader` (`findByCode`), `LinkWriter` (`save`, `delete`), `ClickRepository`. **DIP**: `LinkService` depends only on interfaces received through its constructor.
* **Decorator** `CachingLinkReader implements LinkReader` — wraps any `LinkReader` and caches results (an LRU of 1000 entries); `LinkService` does not know about the cache.
* **Observer**: after every redirect, `LinkService` notifies the `ClickListener`s (`StatsListener` counts in memory, `ClickRecorder` writes to the `ClickRepository`); a listener failure does not break the redirect.
* ❓ In `NOTES.md`, for every SOLID principle name a concrete class of your project that illustrates it and an example of a violation you avoided. Explain why `CodeGenerators` must not be a Singleton with mutable state, and where "over-engineering" would appear in the project if you added yet another layer of abstraction.

## Stage 2: Tests (2 pts)

* **Base62** (alphabet `0-9A-Za-z`) — a `@ParameterizedTest` with `@CsvSource` (encoding and decoding, the boundary values `0` and `Long.MAX_VALUE`), `assertThrows` for invalid characters.
* **LinkService** with **Mockito** (`@ExtendWith(MockitoExtension.class)`, `@Mock`, `@InjectMocks`):
  * `when(...).thenReturn(...)`, `thenThrow(...)` — for `findByCode`, an alias conflict and a database failure;
  * `verify(writer).save(any())`, `verify(writer, never()).save(any())` for an invalid request, `verifyNoMoreInteractions`;
  * `ArgumentCaptor<ShortLink>` — checking that the saved link has the right `code` and `expiresAt` (with a fixed `Clock.fixed(...)`);
  * a `spy` on `StatsListener` — checking that it is called exactly once per redirect.
* ❓ What do you deliberately **not** mock (records, `Clock` — a real `Clock.fixed` is used, `Base62`) and why is mocking value objects a bad sign?
* `@Nested` classes for scenarios (`WhenAliasIsTaken`, `WhenLinkExpired`), `@DisplayName`, test names in the style `resolve_returns_410_when_link_expired`.
* `@TempDir` — a test of importing links from a CSV file; `assertTimeout` — generating 100,000 codes in < 1 s.
* AssertJ: `extracting`, `containsExactly`, `satisfies`, `hasMessageContaining`.
* JaCoCo: a report in `target/site/jacoco/index.html`, a `check` rule — **≥ 80%** line coverage for the `service` package; the build fails below that.
* ❓ Check your tests against FIRST. Which one is the slowest and why?

## Stage 3: JDBC (3 pts)

```sql
CREATE TABLE links (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code        VARCHAR(32)  NOT NULL UNIQUE,
  url         VARCHAR(2048) NOT NULL,
  created_at  TIMESTAMP NOT NULL,
  expires_at  TIMESTAMP,
  clicks      BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE clicks (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  link_id   BIGINT NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  at        TIMESTAMP NOT NULL,
  referrer  VARCHAR(255)
);
CREATE INDEX idx_clicks_link_at ON clicks(link_id, at);
```

* `JdbcLinkRepository implements LinkReader, LinkWriter` — `PreparedStatement` only, the generated `id` via `RETURN_GENERATED_KEYS`, `Optional` for lookups, a `UNIQUE` violation → a domain `AliasTakenException` (by `SQLState` `23505`).
* **SQL injection**: an integration test looks up the code `x' OR '1'='1` — the result is empty. ❓ Show (in a test with a separate "bad" implementation) that with string concatenation this query would return all links.
* **Transaction** `recordClick(code, referrer)`: an insert into `clicks` + `UPDATE links SET clicks = clicks + 1`, atomically (`setAutoCommit(false)`, `commit`, `rollback` in `catch`). Test: if the second operation fails, nothing appears in `clicks`.
* **Batch insert**: `importCsv(Path)` adds 10,000 links with `addBatch`/`executeBatch` in a single transaction. ❓ Compare the time with one-by-one inserts with `autoCommit = true`.
* **Report**: the top 10 links by redirects over the last 7 days — `JOIN` + `GROUP BY` + `ORDER BY` + `LIMIT`, and the number of redirects per day for one link.
* **Connection pool** HikariCP (`maximumPoolSize = 10`); the `DataSource` is injected into the repositories. Integration tests run on H2 in PostgreSQL mode (or on Testcontainers with PostgreSQL — optional).
* ❓ Briefly: what would JPA/Hibernate give this project and what would you pay for it? Which N+1 problem would you get in the report?

## Stage 4: HTTP, Logging, Docker (3 pts)

### REST API

* `HttpApi` on `com.sun.net.httpserver.HttpServer` with a virtual-thread executor. JSON via Jackson (records, `JavaTimeModule`).

| Situation | Code |
| --- | --- |
| link created | `201` + a `Location` header |
| redirect | `302` + `Location` (or `301` for "permanent" links — explain the difference for caching) |
| invalid body / URL | `400` |
| code does not exist | `404` |
| link expired | `410 Gone` |
| alias taken | `409 Conflict` |
| not `application/json` | `415` |
| unexpected error | `500` without a stack trace in the body |

* A single error format: `{"error": "ALIAS_TAKEN", "message": "...", "requestId": "..."}`.
* An end-to-end **e2e test** through `java.net.http.HttpClient` with `followRedirects(Redirect.NEVER)`: create → follow (check `302` and `Location`) → get the stats → delete → `404`.
* Before creating a link, `LinkChecker` checks that the target URL is reachable with a `HEAD` request, a 2 s timeout and **retries** with exponential backoff (100, 200, 400 ms) for `429`/`503`/timeouts; `Retry-After` is respected.

### Logging

* SLF4J + Logback, a `logback.xml` with a console appender and a pattern containing `%X{requestId}`.
* `RequestIdFilter` takes `X-Request-Id` from the request or generates a new one, puts it into the **MDC**, returns it in a response header and **clears the MDC in `finally`** (❓ why is this critical with a pool/virtual threads?).
* Levels: `INFO` — creating and deleting links; `DEBUG` — cache hits/misses; `WARN` — an unreachable target URL; `ERROR` — only unexpected exceptions, with the exception object as the last argument.
* **Do not log** full URLs with query parameters (they may contain tokens) — mask the query string: `https://example.com/path?***`. ❓ What else must never be written to logs?

### Docker

* A **multi-stage** `Dockerfile`: a `build` stage on `maven:3.9-eclipse-temurin-21` (first `COPY pom.xml` + `dependency:go-offline` to cache the dependency layer, then `COPY src`), a `runtime` stage on `eclipse-temurin:21-jre` with an unprivileged user and `ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]`.
* ❓ Change one line of code and rebuild the image — which layers come from the cache? Compare the image size with a single-stage build.
* `docker-compose.yml`: services `db` (`postgres:16` with a volume and a `healthcheck` using `pg_isready`) and `app` (`depends_on: db: condition: service_healthy`, the variables `DB_URL`, `DB_USER`, `DB_PASSWORD`, `CODE_GENERATOR`, port `8080:8080`). Passwords go into `.env` (not in the repository; commit `.env.example`).
* `docker compose up --build` → the e2e scenario with `curl` works; `docker compose down -v` cleans everything up.

Commit, tag it `lab26` and push.
