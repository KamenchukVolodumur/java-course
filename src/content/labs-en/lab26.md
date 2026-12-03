---
title: Lab 26: A Link Shortener Service — from SOLID and Tests to JDBC, REST and Docker
description: An end-to-end project: a layered architecture following SOLID, Strategy, Factory, Decorator, Observer and Builder; JUnit 5 and AssertJ unit tests, Mockito with ArgumentCaptor and spy, JaCoCo coverage; a JDBC repository with transactions, batch inserts, JOIN and GROUP BY and SQL injection protection; a REST API on the built-in HttpServer with Jackson, status codes and an error format, HttpClient with retries; SLF4J logging with MDC; a multi-stage Dockerfile and Docker Compose with PostgreSQL.
---

## Before You Start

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

## Stage 1: Domain, SOLID and Patterns

### 1.1. The Domain

| Type | Requirements |
| --- | --- |
| `ShortLink` | a record: `id` (`null` until saved), `code`, `url`, `createdAt`, `expiresAt` (`null` — no expiry), `clicks`; `boolean isExpired(Clock clock)` — `true` if `expiresAt` is set and the current time of `clock` is not before it |
| `ShortenRequest` | a **Builder**: a required `url`, optional `alias`, `ttl`, `owner` |

`ShortenRequest` validation:

* the URL — `http`/`https` only (via `URI`);
* `alias` — `[A-Za-z0-9_-]{3,32}`.

Time always comes from an injected `Clock`; there is no argument-less `LocalDateTime.now()` anywhere.

**Reading:** [Records (Java 16)](#05-records/sec-0) · [Patterns in Practice → The Solution: a Builder](#14-patterns-practice/sec-1-h1)

### 1.2. Patterns

| Pattern | Classes | Requirements |
| --- | --- | --- |
| **Strategy** | `CodeGenerator`: `String next(String url)` returns the code for a new short link. Implementations `RandomCodeGenerator`, `SequentialCodeGenerator`, `HashCodeGenerator` | 7 random base62 characters via `SecureRandom` / a thread-safe counter → base62 / the first base62 characters of the URL's SHA-256 (the same URL → the same code) |
| **Factory** | `CodeGenerators.fromConfig(String name)` | returns a generator by name: `"random"`, `"sequential"` (from 1), `"hash"` (8 characters); an unknown name → `IllegalArgumentException` |
| **Decorator** | `CachingLinkReader implements LinkReader` | wraps any `LinkReader`, an LRU cache of 1000 entries; `LinkService` does not know about the cache |
| **Observer** | `ClickListener`: `StatsListener`, `ClickRecorder` | after every visit `LinkService` notifies the listeners; a failing listener does not break the redirect |

**Reading:** [Patterns in Practice → Strategy: an Interchangeable Algorithm](#14-patterns-practice/sec-4) · [Patterns in Practice → Factory: Hiding the Creation Logic](#14-patterns-practice/sec-2) · [Patterns in Practice → Decorator: New Behavior without Changing the Class](#14-patterns-practice/sec-5)

### 1.3. LinkService

`new LinkService(LinkReader reader, LinkWriter writer, CodeGenerator generator, Clock clock)` — all the service logic:

| Method | What it does |
| --- | --- |
| `ShortLink shorten(ShortenRequest request)` | creates a short link: the code is the `alias` if given, otherwise from `generator`; `expiresAt = now + ttl` (no `ttl` — `null`), `clicks = 0`; returns what `writer` saved. A taken `alias` → `AliasTakenException`; a taken generated code — a new one is generated |
| `ShortLink resolve(String code, String referrer)` | handles a visit to the link: an unknown code → `LinkNotFoundException`, an expired link → `LinkExpiredException`; otherwise notifies every listener of the `Click` and returns the link |
| `Optional<ShortLink> find(String code)` | the link by code **without** recording a visit (for statistics) |
| `boolean delete(String code)` | deletes the link; `true` if it existed |
| `void addListener(ClickListener l)` | subscribes a listener to visits |

### 1.4. SOLID

* **ISP**: instead of one "fat" repository — `LinkReader` (`findByCode`), `LinkWriter` (`save`, `delete`), `ClickRepository`.
* **DIP**: `LinkService` depends only on interfaces received through its constructor.
* `CodeGenerators` keeps no mutable state between `fromConfig` calls.

**Reading:** [SOLID and Design Patterns → What SOLID Is](#14-solid-patterns/sec-0-h0) · [SOLID and Design Patterns → Dependency Injection](#14-solid-patterns/sec-5-h2)

## Stage 2: Tests

### 2.1. Base62

First implement `Base62` with the alphabet `0-9A-Za-z`: `String encode(long n)` writes `n ≥ 0` in base 62 (`61` → `"z"`, `62` → `"10"`), `long decode(String s)` is the reverse; an invalid character or an empty string → `IllegalArgumentException`.

A `@ParameterizedTest` with `@CsvSource`:

* encoding and decoding;
* the edge values `0` and `Long.MAX_VALUE`;
* `assertThrows` for invalid characters.

**Reading:** [Testing with JUnit 5 → Parameterized Tests, Timeouts, Temporary Files](#14-testing/sec-2) · [Testing with JUnit 5 → AssertJ — Readable Assertions](#14-testing/sec-3)

### 2.2. LinkService with Mockito

`@ExtendWith(MockitoExtension.class)`, `@Mock`, `@InjectMocks`:

| Tool | What for |
| --- | --- |
| `when(...).thenReturn(...)`, `thenThrow(...)` | `findByCode`, an alias conflict, a database failure |
| `verify(writer).save(any())`, `verify(writer, never()).save(any())`, `verifyNoMoreInteractions` | an invalid request saves nothing |
| `ArgumentCaptor<ShortLink>` | the saved link has the correct `code` and `expiresAt` (with `Clock.fixed(...)`) |
| a `spy` on `StatsListener` | called exactly once per visit |

Do **not** mock records, `Clock` or `Base62` — use the real ones (`Clock.fixed`).

**Reading:** [Logging and Mockito → Mockito: Testing in Isolation](#14-logging-mockito/sec-3) · [Logging and Mockito → Mockito: Advanced Features](#14-logging-mockito/sec-4)

### 2.3. Test Structure

* `@Nested` classes for scenarios: `WhenAliasIsTaken`, `WhenLinkExpired`.
* `@DisplayName`; test names in the style `resolve_returns_410_when_link_expired`.
* `@TempDir` — importing links from a CSV file.
* `assertTimeout` — generating 100,000 codes in < 1 s.
* AssertJ: `extracting`, `containsExactly`, `satisfies`, `hasMessageContaining`.

**Reading:** [Testing with JUnit 5 → Project and Package Structure](#14-testing/sec-0) · [Testing with JUnit 5 → What and How to Test](#14-testing/sec-4)

### 2.4. JaCoCo

* The report at `target/site/jacoco/index.html`.
* A `check` rule: **≥ 80%** line coverage for the `service` package; below that the build fails.

**Reading:** [Testing with JUnit 5 → Code Coverage (JaCoCo)](#14-testing/sec-4-h3)

## Stage 3: JDBC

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

### 3.1. JdbcLinkRepository

`JdbcLinkRepository implements LinkReader, LinkWriter`:

* `PreparedStatement` only;
* the generated `id` — via `RETURN_GENERATED_KEYS`;
* lookups return an `Optional`;
* a `UNIQUE` violation (`SQLState` `23505`) → the domain `AliasTakenException`.

**Reading:** [Databases and JDBC → JDBC: Connections and Queries](#14-jdbc/sec-2) · [Databases and JDBC → Getting the Generated id](#14-jdbc/sec-2-h0) · [Databases and JDBC → The Repository Pattern and an Overview of ORM](#14-jdbc/sec-5)

### 3.2. SQL Injection

An integration test looks up the code `x' OR '1'='1`:

| Implementation | Result |
| --- | --- |
| `JdbcLinkRepository` (`PreparedStatement`) | empty |
| a test-only `UnsafeLinkReader` with string concatenation | **all** links |

**Reading:** [Databases and JDBC → SQL Injection](#14-jdbc/sec-3) · [Databases and JDBC → The Protection — PreparedStatement](#14-jdbc/sec-3-h0)

### 3.3. The recordClick Transaction

`void recordClick(String code, String referrer, Instant at)` records a visit to the link and increments its counter. An unknown code → `LinkNotFoundException`, nothing is written. Atomically:

1. inserts into `clicks`;
2. runs `UPDATE links SET clicks = clicks + 1`.

`setAutoCommit(false)`, `commit`, `rollback` in `catch`. Test: the second operation fails → nothing appears in `clicks`.

**Reading:** [Databases and JDBC → Transactions (ACID)](#14-jdbc/sec-4-h0)

### 3.4. Batch Insert

`int importCsv(Path file, Instant createdAt)` adds the links from a CSV file (lines `code,url`) and returns how many were imported. 10,000 links — via `addBatch`/`executeBatch` in one transaction.

`ImportBench` (`main`) prints the time of the batch insert and of one-by-one inserts with `autoCommit = true`.

**Reading:** [Databases and JDBC → Batch Operations](#14-jdbc/sec-4-h1)

### 3.5. Reports

* `List<LinkCount> topLinks(Instant since, int limit)` — the `limit` links with the most visits after `since` (ties by code), e.g. the top 10 over the last 7 days; `record LinkCount(String code, long clicks)`. Via `JOIN` + `GROUP BY` + `ORDER BY` + `LIMIT`;
* the number of visits per day for one link.

**Reading:** [Databases and JDBC → JOIN — Data from Several Tables](#14-jdbc/sec-1-h3) · [Databases and JDBC → Aggregation — GROUP BY](#14-jdbc/sec-1-h4)

### 3.6. A Connection Pool

* HikariCP, `maximumPoolSize = 10`; the `DataSource` is injected into the repositories.
* Integration tests — on H2 in PostgreSQL mode (or Testcontainers with PostgreSQL — optional).

**Reading:** [Databases and JDBC → Connection Pools](#14-jdbc/sec-4-h2)

## Stage 4: HTTP, Logging, Docker

### 4.1. REST API

`HttpApi` on `com.sun.net.httpserver.HttpServer` with a virtual-thread executor. JSON — Jackson (records, `JavaTimeModule`).

| Situation | Code |
| --- | --- |
| link created | `201` + a `Location` header |
| redirect | `302` + `Location` (`301` for "permanent" links) |
| invalid body / URL | `400` |
| the code does not exist | `404` |
| the link has expired | `410 Gone` |
| the alias is taken | `409 Conflict` |
| not `application/json` | `415` |
| an unexpected error | `500` without a stack trace in the body |

A single error format:

```json
{"error": "ALIAS_TAKEN", "message": "...", "requestId": "..."}
```

**Reading:** [HTTP, REST and JSON → The Simplest HTTP Server without Frameworks](#14-http-rest/sec-6) · [HTTP, REST and JSON → REST APIs](#14-http-rest/sec-2) · [HTTP, REST and JSON → Status Codes](#14-http-rest/sec-1-h1)

### 4.2. An e2e Test

Via `java.net.http.HttpClient` with `followRedirects(Redirect.NEVER)`:

1. create a link;
2. visit it — `302` and the correct `Location`;
3. fetch the statistics;
4. delete it;
5. visit again — `404`.

**Reading:** [HTTP, REST and JSON → The Client: HttpClient](#14-http-rest/sec-4) · [HTTP, REST and JSON → Deserializing JSON with Jackson](#14-http-rest/sec-5)

### 4.3. LinkChecker

Before creating a link it checks that the target URL responds, with a `HEAD` request (an unreachable URL — a `WARN` entry, see 4.4):

* a 2 s timeout;
* **retries** with exponential backoff of 100, 200, 400 ms for `429`/`503`/timeouts;
* the `Retry-After` header is honoured.

**Reading:** [HTTP, REST and JSON → The Client: HttpClient](#14-http-rest/sec-4) · [HTTP, REST and JSON → Retries](#14-http-rest/sec-4-h1) · [Virtual Threads → Creating](#09-virtual-threads/sec-1)

### 4.4. Logging

SLF4J + Logback, a `logback.xml` with a console appender and a pattern containing `%X{requestId}`.

`RequestIdFilter`:

* takes `X-Request-Id` from the request or generates a new one;
* puts it into the **MDC** and returns it in a response header;
* **clears the MDC in `finally`**.

| Level | What to log |
| --- | --- |
| `INFO` | creating and deleting links |
| `DEBUG` | cache hit/miss |
| `WARN` | an unreachable target URL |
| `ERROR` | only unexpected exceptions, with the exception object as the last argument |

Log URLs with the query string masked: `https://example.com/path?***`.

Tests:

| Test | What to check |
| --- | --- |
| `mdcIsCleared()` | after a request is handled, `MDC.get("requestId")` in the handler thread is `null` |
| `queryIsMasked()` | `mask("https://a.com/p?token=1")` → `https://a.com/p?***` |

**Reading:** [Logging and Mockito → SLF4J and Logback](#14-logging-mockito/sec-1) · [Logging and Mockito → MDC — the Request Context](#14-logging-mockito/sec-2-h0) · [Logging and Mockito → What NOT to Log](#14-logging-mockito/sec-2-h1)

### 4.5. Docker

**A multi-stage `Dockerfile`:**

| Stage | Image | Steps |
| --- | --- | --- |
| `build` | `maven:3.9-eclipse-temurin-21` | `COPY pom.xml` + `dependency:go-offline` (the dependency layer), then `COPY src` and the build |
| `runtime` | `eclipse-temurin:21-jre` | an unprivileged user; `ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]` |

Check: change one line of code and rebuild — the `dependency:go-offline` step is marked `CACHED`.

**`docker-compose.yml`:**

| Service | Requirements |
| --- | --- |
| `db` | `postgres:16` with a volume and a `healthcheck` on `pg_isready` |
| `app` | `depends_on: db: condition: service_healthy`; the variables `DB_URL`, `DB_USER`, `DB_PASSWORD`, `CODE_GENERATOR`; port `8080:8080` |

* Passwords go into `.env` (not in the repository); commit `.env.example`.
* `docker compose up --build` → the e2e scenario with `curl` works.
* `docker compose down -v` removes everything.

Commit, tag it `lab26` and push.

**Reading:** [Docker → A Dockerfile for a Java Application](#14-docker/sec-1) · [Docker → Multi-Stage Builds and Layer Caching](#14-docker/sec-2) · [Docker Compose: an Application + a Database](#14-docker/sec-3)
