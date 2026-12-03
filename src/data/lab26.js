export const lab26 = {
  id: "Lab26",
  title: "Лабораторна 26: Сервіс коротких посилань — від SOLID і тестів до JDBC, REST і Docker",
  description: "Наскрізний проєкт: шарова архітектура за SOLID, Strategy, Factory, Decorator, Observer і Builder; модульні тести JUnit 5 і AssertJ, Mockito з ArgumentCaptor і spy, покриття JaCoCo; репозиторій на JDBC з транзакціями, пакетними вставками, JOIN і GROUP BY та захистом від SQL-ін'єкцій; REST API на вбудованому HttpServer з Jackson, коди статусу й формат помилок, HttpClient з повторними спробами; логування SLF4J з MDC; багатоетапний Dockerfile і Docker Compose з PostgreSQL.",
  sections: [
    {
      title: "Перед початком",
      content: `
Лабораторні 10–12 будували банківський модуль крок за кроком. Ця — підсумкова і самостійна: ви з нуля пишете невеликий, але повноцінний сервіс коротких посилань (як bit.ly) і застосовуєте **все** з розділу «Додатково» разом.

\`\`\`text
POST /api/links            {"url": "https://example.com/very/long", "alias": "promo", "ttlDays": 7}
                           → 201 Created, Location: /promo, {"code": "promo", "shortUrl": "http://localhost:8080/promo", ...}
GET  /promo                → 302 Found, Location: https://example.com/very/long
GET  /api/links/promo/stats → 200 {"code": "promo", "clicks": 42, "lastWeek": [...]}
DELETE /api/links/promo    → 204
\`\`\`

\`\`\`text
src/main/java/pl/mini/shortener/
├── App.java                  ← складання залежностей вручну (composition root)
├── domain/      ShortLink, Click, ShortenRequest, LinkExpiredException, ...
├── service/     LinkService, CodeGenerator (+ реалізації), CodeGenerators, ClickListener, StatsListener
├── repository/  LinkReader, LinkWriter, ClickRepository, InMemory*, Jdbc*, CachingLinkReader
├── web/         HttpApi, JsonMapper, ErrorResponse, RequestIdFilter
└── config/      AppConfig
\`\`\`

### Правила

* Залежності шарів — лише всередину: \`web → service → domain\`, \`repository\` реалізує інтерфейси, оголошені для сервісу. \`domain\` не знає ні про JDBC, ні про HTTP.
* Жодних фреймворків DI/веб (Spring тощо). Дозволені: JUnit 5, AssertJ, Mockito, Jackson, SLF4J + Logback, HikariCP, драйвери H2/PostgreSQL, Testcontainers.
* Конфігурація — зі змінних середовища з розумними значеннями за замовчуванням.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
@ParameterizedTest
@CsvSource({ "0, 0", "61, z", "62, 10", "3843, zz" })     // алфавіт 0-9A-Za-z
void encodes_number_in_base62(long n, String expected) {
    assertThat(Base62.encode(n)).isEqualTo(expected);
}
\`\`\`

\`\`\`java
when(reader.findByCode("promo")).thenReturn(Optional.of(link));
service.resolve("promo");
verify(clicks).record(captor.capture());
assertThat(captor.getValue().referrer()).isEqualTo("google.com");
\`\`\`

\`\`\`java
try (PreparedStatement ps = c.prepareStatement("SELECT * FROM links WHERE code = ?")) {
    ps.setString(1, code);                        // ніякої конкатенації рядків
}
\`\`\`
`
    },
    {
      title: "Етап 1: Домен, SOLID і патерни",
      content: `
### 1.1. Домен

| Тип | Вимоги |
| --- | --- |
| \`ShortLink\` | record: \`id\` (\`null\`, поки не збережено), \`code\`, \`url\`, \`createdAt\`, \`expiresAt\` (\`null\` — безстрокове), \`clicks\`; \`boolean isExpired(Clock clock)\` — \`true\`, якщо \`expiresAt\` задано і поточний час \`clock\` уже не раніше за нього |
| \`ShortenRequest\` | **Builder**: обов'язковий \`url\`, необов'язкові \`alias\`, \`ttl\`, \`owner\` |

Валідація \`ShortenRequest\`:

* URL — лише \`http\`/\`https\` (через \`URI\`);
* \`alias\` — \`[A-Za-z0-9_-]{3,32}\`.

Час завжди береться з інжектованого \`Clock\`, ніде немає \`LocalDateTime.now()\` без аргументів.

**Матеріал:** [Records (Java 16)](#05-records/sec-0) · [Патерни на практиці → Рішення: Builder](#14-patterns-practice/sec-1-h1)

### 1.2. Патерни

| Патерн | Класи | Вимоги |
| --- | --- | --- |
| **Strategy** | \`CodeGenerator\`: \`String next(String url)\` повертає код для нового короткого посилання. Реалізації \`RandomCodeGenerator\`, \`SequentialCodeGenerator\`, \`HashCodeGenerator\` | 7 випадкових символів base62 через \`SecureRandom\` / потокобезпечний лічильник → base62 / перші символи base62 від SHA-256 URL (той самий URL → той самий код) |
| **Factory** | \`CodeGenerators.fromConfig(String name)\` | повертає генератор за назвою: \`"random"\`, \`"sequential"\` (з 1), \`"hash"\` (8 символів); невідома назва → \`IllegalArgumentException\` |
| **Decorator** | \`CachingLinkReader implements LinkReader\` | обгортає будь-який \`LinkReader\`, LRU-кеш на 1000 записів; \`LinkService\` не знає про кеш |
| **Observer** | \`ClickListener\`: \`StatsListener\`, \`ClickRecorder\` | після кожного переходу \`LinkService\` сповіщає слухачів; збій слухача не ламає редирект |

**Матеріал:** [Патерни на практиці → Strategy: змінний алгоритм](#14-patterns-practice/sec-4) · [Патерни на практиці → Factory: приховуємо логіку створення](#14-patterns-practice/sec-2) · [Патерни на практиці → Decorator: нова поведінка без зміни класу](#14-patterns-practice/sec-5)

### 1.3. LinkService

\`new LinkService(LinkReader reader, LinkWriter writer, CodeGenerator generator, Clock clock)\` — уся логіка сервісу:

| Метод | Що робить |
| --- | --- |
| \`ShortLink shorten(ShortenRequest request)\` | створює коротке посилання: код — \`alias\`, якщо він заданий, інакше від \`generator\`; \`expiresAt = now + ttl\` (без \`ttl\` — \`null\`), \`clicks = 0\`; повертає те, що зберіг \`writer\`. Зайнятий \`alias\` → \`AliasTakenException\`; зайнятий згенерований код — генерується новий |
| \`ShortLink resolve(String code, String referrer)\` | обробляє перехід за посиланням: невідомий код → \`LinkNotFoundException\`, прострочене → \`LinkExpiredException\`; інакше сповіщає всіх слухачів про \`Click\` і повертає посилання |
| \`Optional<ShortLink> find(String code)\` | посилання за кодом **без** реєстрації переходу (для статистики) |
| \`boolean delete(String code)\` | видаляє посилання; \`true\`, якщо воно було |
| \`void addListener(ClickListener l)\` | підписує слухача на переходи |

### 1.4. SOLID

* **ISP**: замість одного «товстого» репозиторію — \`LinkReader\` (\`findByCode\`), \`LinkWriter\` (\`save\`, \`delete\`), \`ClickRepository\`.
* **DIP**: \`LinkService\` залежить лише від інтерфейсів, отриманих через конструктор.
* \`CodeGenerators\` не зберігає змінюваного стану між викликами \`fromConfig\`.

**Матеріал:** [SOLID і патерни проєктування → Що таке SOLID](#14-solid-patterns/sec-0-h0) · [SOLID і патерни проєктування → Dependency Injection](#14-solid-patterns/sec-5-h2)
`
    },
    {
      title: "Етап 2: Тести",
      content: `
### 2.1. Base62

Спершу реалізуйте \`Base62\` з алфавітом \`0-9A-Za-z\`: \`String encode(long n)\` записує \`n ≥ 0\` у системі з основою 62 (\`61\` → \`"z"\`, \`62\` → \`"10"\`), \`long decode(String s)\` — зворотне перетворення; некоректний символ або порожній рядок → \`IllegalArgumentException\`.

\`@ParameterizedTest\` з \`@CsvSource\`:

* кодування і декодування;
* граничні значення \`0\` і \`Long.MAX_VALUE\`;
* \`assertThrows\` для некоректних символів.

**Матеріал:** [Тестування з JUnit 5 → Параметризовані тести, тайм-аути, тимчасові файли](#14-testing/sec-2) · [Тестування з JUnit 5 → AssertJ — читабельні перевірки](#14-testing/sec-3)

### 2.2. LinkService з Mockito

\`@ExtendWith(MockitoExtension.class)\`, \`@Mock\`, \`@InjectMocks\`:

| Інструмент | Для чого |
| --- | --- |
| \`when(...).thenReturn(...)\`, \`thenThrow(...)\` | \`findByCode\`, конфлікт alias, збій БД |
| \`verify(writer).save(any())\`, \`verify(writer, never()).save(any())\`, \`verifyNoMoreInteractions\` | невалідний запит нічого не зберігає |
| \`ArgumentCaptor<ShortLink>\` | збережене посилання має правильні \`code\` і \`expiresAt\` (з \`Clock.fixed(...)\`) |
| \`spy\` на \`StatsListener\` | викликаний рівно один раз за перехід |

Records, \`Clock\` і \`Base62\` **не** мокайте — беріть справжні (\`Clock.fixed\`).

**Матеріал:** [Логування і Mockito → Mockito: тестування в ізоляції](#14-logging-mockito/sec-3) · [Логування і Mockito → Mockito: просунуті можливості](#14-logging-mockito/sec-4)

### 2.3. Структура тестів

* \`@Nested\` класи для сценаріїв: \`WhenAliasIsTaken\`, \`WhenLinkExpired\`.
* \`@DisplayName\`; назви тестів у стилі \`resolve_returns_410_when_link_expired\`.
* \`@TempDir\` — імпорт посилань з CSV-файлу.
* \`assertTimeout\` — генерування 100 000 кодів < 1 с.
* AssertJ: \`extracting\`, \`containsExactly\`, \`satisfies\`, \`hasMessageContaining\`.

**Матеріал:** [Тестування з JUnit 5 → Структура проєкту і пакетів](#14-testing/sec-0) · [Тестування з JUnit 5 → Що і як тестувати](#14-testing/sec-4)

### 2.4. JaCoCo

* Звіт \`target/site/jacoco/index.html\`.
* Правило \`check\`: **≥ 80 %** рядків для пакета \`service\`; менше — збирання падає.

**Матеріал:** [Тестування з JUnit 5 → Покриття коду (JaCoCo)](#14-testing/sec-4-h3)
`
    },
    {
      title: "Етап 3: JDBC",
      content: `
\`\`\`sql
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
\`\`\`

### 3.1. JdbcLinkRepository

\`JdbcLinkRepository implements LinkReader, LinkWriter\`:

* лише \`PreparedStatement\`;
* згенерований \`id\` — через \`RETURN_GENERATED_KEYS\`;
* пошук повертає \`Optional\`;
* порушення \`UNIQUE\` (\`SQLState\` \`23505\`) → доменний \`AliasTakenException\`.

**Матеріал:** [Бази даних і JDBC → JDBC: з'єднання і запити](#14-jdbc/sec-2) · [Бази даних і JDBC → Отримання згенерованого id](#14-jdbc/sec-2-h0) · [Бази даних і JDBC → Патерн Repository і огляд ORM](#14-jdbc/sec-5)

### 3.2. SQL-ін'єкція

Інтеграційний тест шукає код \`x' OR '1'='1\`:

| Реалізація | Результат |
| --- | --- |
| \`JdbcLinkRepository\` (\`PreparedStatement\`) | порожньо |
| тестова \`UnsafeLinkReader\` з конкатенацією рядків | **усі** посилання |

**Матеріал:** [Бази даних і JDBC → SQL-ін'єкції](#14-jdbc/sec-3) · [Бази даних і JDBC → Захист — PreparedStatement](#14-jdbc/sec-3-h0)

### 3.3. Транзакція recordClick

\`void recordClick(String code, String referrer, Instant at)\` записує перехід за посиланням і збільшує його лічильник. Невідомий код → \`LinkNotFoundException\`, нічого не записується. Атомарно:

1. вставка в \`clicks\`;
2. \`UPDATE links SET clicks = clicks + 1\`.

\`setAutoCommit(false)\`, \`commit\`, \`rollback\` у \`catch\`. Тест: друга операція падає → у \`clicks\` нічого не з'являється.

**Матеріал:** [Бази даних і JDBC → Транзакції (ACID)](#14-jdbc/sec-4-h0)

### 3.4. Пакетна вставка

\`int importCsv(Path file, Instant createdAt)\` додає посилання з CSV-файлу (рядки \`code,url\`) і повертає кількість імпортованих. 10 000 посилань — через \`addBatch\`/\`executeBatch\` в одній транзакції.

\`ImportBench\` (\`main\`) друкує час пакетної вставки і поштучної з \`autoCommit = true\`.

**Матеріал:** [Бази даних і JDBC → Пакетні операції](#14-jdbc/sec-4-h1)

### 3.5. Звіти

* \`List<LinkCount> topLinks(Instant since, int limit)\` — \`limit\` посилань з найбільшою кількістю переходів після \`since\` (при рівності — за кодом), наприклад топ-10 за останні 7 днів; \`record LinkCount(String code, long clicks)\`. Через \`JOIN\` + \`GROUP BY\` + \`ORDER BY\` + \`LIMIT\`;
* кількість переходів по днях для одного посилання.

**Матеріал:** [Бази даних і JDBC → JOIN — дані з кількох таблиць](#14-jdbc/sec-1-h3) · [Бази даних і JDBC → Агрегація — GROUP BY](#14-jdbc/sec-1-h4)

### 3.6. Пул з'єднань

* HikariCP, \`maximumPoolSize = 10\`; \`DataSource\` інжектується в репозиторії.
* Інтеграційні тести — на H2 в режимі PostgreSQL (або Testcontainers з PostgreSQL — за бажанням).

**Матеріал:** [Бази даних і JDBC → Пул з'єднань](#14-jdbc/sec-4-h2)
`
    },
    {
      title: "Етап 4: HTTP, логування, Docker",
      content: `
### 4.1. REST API

\`HttpApi\` на \`com.sun.net.httpserver.HttpServer\` з виконавцем на віртуальних потоках. JSON — Jackson (records, \`JavaTimeModule\`).

| Ситуація | Код |
| --- | --- |
| посилання створено | \`201\` + заголовок \`Location\` |
| редирект | \`302\` + \`Location\` (\`301\` — для «постійних» посилань) |
| невалідне тіло / URL | \`400\` |
| код не існує | \`404\` |
| посилання прострочене | \`410 Gone\` |
| alias зайнятий | \`409 Conflict\` |
| не \`application/json\` | \`415\` |
| неочікувана помилка | \`500\` без стек-трейсу в тілі |

Єдиний формат помилки:

\`\`\`json
{"error": "ALIAS_TAKEN", "message": "...", "requestId": "..."}
\`\`\`

**Матеріал:** [HTTP, REST і JSON → Найпростіший HTTP-сервер без фреймворків](#14-http-rest/sec-6) · [HTTP, REST і JSON → REST API](#14-http-rest/sec-2) · [HTTP, REST і JSON → Коди статусу](#14-http-rest/sec-1-h1)

### 4.2. e2e-тест

Через \`java.net.http.HttpClient\` з \`followRedirects(Redirect.NEVER)\`:

1. створити посилання;
2. перейти — \`302\` і правильний \`Location\`;
3. отримати статистику;
4. видалити;
5. перейти ще раз — \`404\`.

**Матеріал:** [HTTP, REST і JSON → Клієнт: HttpClient](#14-http-rest/sec-4) · [HTTP, REST і JSON → Десеріалізація JSON через Jackson](#14-http-rest/sec-5)

### 4.3. LinkChecker

Перед створенням посилання перевіряє, чи цільовий URL відповідає, запитом \`HEAD\` (недоступний URL — запис \`WARN\`, див. 4.4):

* тайм-аут 2 с;
* **повторні спроби** з експоненційною затримкою 100, 200, 400 мс для \`429\`/\`503\`/тайм-аутів;
* заголовок \`Retry-After\` поважається.

**Матеріал:** [HTTP, REST і JSON → Клієнт: HttpClient](#14-http-rest/sec-4) · [HTTP, REST і JSON → Повторні спроби](#14-http-rest/sec-4-h1) · [Віртуальні потоки → Створення](#09-virtual-threads/sec-1)

### 4.4. Логування

SLF4J + Logback, \`logback.xml\` з консольним appender-ом і шаблоном з \`%X{requestId}\`.

\`RequestIdFilter\`:

* бере \`X-Request-Id\` з запиту або генерує новий;
* кладе в **MDC** і повертає в заголовку відповіді;
* **очищає MDC у \`finally\`**.

| Рівень | Що логувати |
| --- | --- |
| \`INFO\` | створення й видалення посилань |
| \`DEBUG\` | кеш hit/miss |
| \`WARN\` | недоступний цільовий URL |
| \`ERROR\` | лише неочікувані винятки, об'єкт винятку — останнім аргументом |

URL логуйте з замаскованим query-рядком: \`https://example.com/path?***\`.

Тести:

| Тест | Що перевірити |
| --- | --- |
| \`mdcIsCleared()\` | після обробки запиту \`MDC.get("requestId")\` у потоці обробника — \`null\` |
| \`queryIsMasked()\` | \`mask("https://a.com/p?token=1")\` → \`https://a.com/p?***\` |

**Матеріал:** [Логування і Mockito → SLF4J і Logback](#14-logging-mockito/sec-1) · [Логування і Mockito → MDC — контекст запиту](#14-logging-mockito/sec-2-h0) · [Логування і Mockito → Що НЕ логувати](#14-logging-mockito/sec-2-h1)

### 4.5. Docker

**Багатоетапний \`Dockerfile\`:**

| Етап | Образ | Кроки |
| --- | --- | --- |
| \`build\` | \`maven:3.9-eclipse-temurin-21\` | \`COPY pom.xml\` + \`dependency:go-offline\` (шар залежностей), потім \`COPY src\` і збирання |
| \`runtime\` | \`eclipse-temurin:21-jre\` | непривілейований користувач; \`ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]\` |

Перевірка: змініть один рядок коду і перезберіть — крок \`dependency:go-offline\` позначений \`CACHED\`.

**\`docker-compose.yml\`:**

| Сервіс | Вимоги |
| --- | --- |
| \`db\` | \`postgres:16\` з томом і \`healthcheck\` на \`pg_isready\` |
| \`app\` | \`depends_on: db: condition: service_healthy\`; змінні \`DB_URL\`, \`DB_USER\`, \`DB_PASSWORD\`, \`CODE_GENERATOR\`; порт \`8080:8080\` |

* Паролі — у \`.env\` (не в репозиторії); закомітьте \`.env.example\`.
* \`docker compose up --build\` → e2e-сценарій з \`curl\` працює.
* \`docker compose down -v\` прибирає все.

Закомітьте, позначте тегом \`lab26\` і запуште.

**Матеріал:** [Dockerfile для Java-застосунку](#14-docker/sec-1) · [Docker → Багатоетапне збирання і кешування шарів](#14-docker/sec-2) · [Docker Compose: застосунок + база даних](#14-docker/sec-3)
`
    }
  ]
};
