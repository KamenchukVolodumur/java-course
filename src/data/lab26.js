export const lab26 = {
  id: "Lab26",
  title: "Лабораторна 26: Сервіс коротких посилань — від SOLID і тестів до JDBC, REST і Docker",
  description: "Наскрізний проєкт: шарова архітектура за SOLID, Strategy, Factory, Decorator, Observer і Builder; модульні тести JUnit 5 і AssertJ, Mockito з ArgumentCaptor і spy, покриття JaCoCo; репозиторій на JDBC з транзакціями, пакетними вставками, JOIN і GROUP BY та захистом від SQL-ін'єкцій; REST API на вбудованому HttpServer з Jackson, коди статусу й формат помилок, HttpClient з повторними спробами; логування SLF4J з MDC; багатоетапний Dockerfile і Docker Compose з PostgreSQL.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 14.1 «Тестування з JUnit 5», 14.2 «SOLID і патерни проєктування», 14.3 «Патерни на практиці», 14.4 «HTTP, REST і JSON», 14.5 «Бази даних і JDBC», 14.6 «Логування і Mockito», 14.7 «Docker» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Домен, SOLID і патерни (2 б.)",
      content: `
### 1.1. Домен

| Тип | Вимоги |
| --- | --- |
| \`ShortLink\` | record: \`id\`, \`code\`, \`url\`, \`createdAt\`, \`expiresAt\`, \`clicks\`; \`boolean isExpired(Clock clock)\` |
| \`ShortenRequest\` | **Builder**: обов'язковий \`url\`, необов'язкові \`alias\`, \`ttl\`, \`owner\` |

Валідація \`ShortenRequest\`:

* URL — лише \`http\`/\`https\` (через \`URI\`);
* \`alias\` — \`[A-Za-z0-9_-]{3,32}\`.

Час завжди береться з інжектованого \`Clock\`, ніде немає \`LocalDateTime.now()\` без аргументів.

### 1.2. Патерни

| Патерн | Класи | Вимоги |
| --- | --- | --- |
| **Strategy** | \`CodeGenerator\`: \`RandomCodeGenerator\`, \`SequentialCodeGenerator\`, \`HashCodeGenerator\` | 7 символів base62 через \`SecureRandom\` / лічильник → base62 / перші символи SHA-256 від URL |
| **Factory** | \`CodeGenerators.fromConfig(String name)\` | невідома назва → \`IllegalArgumentException\` |
| **Decorator** | \`CachingLinkReader implements LinkReader\` | обгортає будь-який \`LinkReader\`, LRU-кеш на 1000 записів; \`LinkService\` не знає про кеш |
| **Observer** | \`ClickListener\`: \`StatsListener\`, \`ClickRecorder\` | після кожного переходу \`LinkService\` сповіщає слухачів; збій слухача не ламає редирект |

### 1.3. SOLID

* **ISP**: замість одного «товстого» репозиторію — \`LinkReader\` (\`findByCode\`), \`LinkWriter\` (\`save\`, \`delete\`), \`ClickRepository\`.
* **DIP**: \`LinkService\` залежить лише від інтерфейсів, отриманих через конструктор.
* \`CodeGenerators\` не зберігає змінюваного стану між викликами \`fromConfig\`.
`
    },
    {
      title: "Етап 2: Тести (2 б.)",
      content: `
### 2.1. Base62

\`@ParameterizedTest\` з \`@CsvSource\`:

* кодування і декодування;
* граничні значення \`0\` і \`Long.MAX_VALUE\`;
* \`assertThrows\` для некоректних символів.

### 2.2. LinkService з Mockito

\`@ExtendWith(MockitoExtension.class)\`, \`@Mock\`, \`@InjectMocks\`:

| Інструмент | Для чого |
| --- | --- |
| \`when(...).thenReturn(...)\`, \`thenThrow(...)\` | \`findByCode\`, конфлікт alias, збій БД |
| \`verify(writer).save(any())\`, \`verify(writer, never()).save(any())\`, \`verifyNoMoreInteractions\` | невалідний запит нічого не зберігає |
| \`ArgumentCaptor<ShortLink>\` | збережене посилання має правильні \`code\` і \`expiresAt\` (з \`Clock.fixed(...)\`) |
| \`spy\` на \`StatsListener\` | викликаний рівно один раз за перехід |

Records, \`Clock\` і \`Base62\` **не** мокайте — беріть справжні (\`Clock.fixed\`).

### 2.3. Структура тестів

* \`@Nested\` класи для сценаріїв: \`WhenAliasIsTaken\`, \`WhenLinkExpired\`.
* \`@DisplayName\`; назви тестів у стилі \`resolve_returns_410_when_link_expired\`.
* \`@TempDir\` — імпорт посилань з CSV-файлу.
* \`assertTimeout\` — генерування 100 000 кодів < 1 с.
* AssertJ: \`extracting\`, \`containsExactly\`, \`satisfies\`, \`hasMessageContaining\`.

### 2.4. JaCoCo

* Звіт \`target/site/jacoco/index.html\`.
* Правило \`check\`: **≥ 80 %** рядків для пакета \`service\`; менше — збирання падає.
`
    },
    {
      title: "Етап 3: JDBC (3 б.)",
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

### 3.2. SQL-ін'єкція

Інтеграційний тест шукає код \`x' OR '1'='1\`:

| Реалізація | Результат |
| --- | --- |
| \`JdbcLinkRepository\` (\`PreparedStatement\`) | порожньо |
| тестова \`UnsafeLinkReader\` з конкатенацією рядків | **усі** посилання |

### 3.3. Транзакція recordClick

\`recordClick(code, referrer)\` атомарно:

1. вставка в \`clicks\`;
2. \`UPDATE links SET clicks = clicks + 1\`.

\`setAutoCommit(false)\`, \`commit\`, \`rollback\` у \`catch\`. Тест: друга операція падає → у \`clicks\` нічого не з'являється.

### 3.4. Пакетна вставка

\`importCsv(Path)\` додає 10 000 посилань через \`addBatch\`/\`executeBatch\` в одній транзакції.

\`ImportBench\` (\`main\`) друкує час пакетної вставки і поштучної з \`autoCommit = true\`.

### 3.5. Звіти

* топ-10 посилань за переходами за останні 7 днів — \`JOIN\` + \`GROUP BY\` + \`ORDER BY\` + \`LIMIT\`;
* кількість переходів по днях для одного посилання.

### 3.6. Пул з'єднань

* HikariCP, \`maximumPoolSize = 10\`; \`DataSource\` інжектується в репозиторії.
* Інтеграційні тести — на H2 в режимі PostgreSQL (або Testcontainers з PostgreSQL — за бажанням).
`
    },
    {
      title: "Етап 4: HTTP, логування, Docker (3 б.)",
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

### 4.2. e2e-тест

Через \`java.net.http.HttpClient\` з \`followRedirects(Redirect.NEVER)\`:

1. створити посилання;
2. перейти — \`302\` і правильний \`Location\`;
3. отримати статистику;
4. видалити;
5. перейти ще раз — \`404\`.

### 4.3. LinkChecker

Перед створенням перевіряє доступність цільового URL запитом \`HEAD\`:

* тайм-аут 2 с;
* **повторні спроби** з експоненційною затримкою 100, 200, 400 мс для \`429\`/\`503\`/тайм-аутів;
* заголовок \`Retry-After\` поважається.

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
`
    }
  ],
  quiz: [
    {
      question: "Чому CachingLinkReader реалізовано як декоратор, а не як if (cacheEnabled) всередині LinkService?",
      options: [
        "Декоратори працюють швидше",
        "Кешування додається без зміни LinkService і репозиторію (OCP): той самий інтерфейс LinkReader, а обгортку можна ввімкнути, вимкнути або поєднати з іншими",
        "Mockito не вміє мокати if",
        "Так вимагає JDBC"
      ],
      answer: 1,
      explanation: "Decorator розширює поведінку через композицію, не чіпаючи ні клієнта, ні обгорнутий об'єкт."
    },
    {
      question: "Що станеться з MDC, якщо RequestIdFilter не очищає його у finally, а запити обслуговує пул потоків?",
      options: [
        "Нічого, MDC очищується автоматично після відповіді",
        "Наступний запит у тому ж потоці успадкує чужий requestId, і логи різних запитів змішаються",
        "Logback кине виняток",
        "MDC працює лише в main-потоці"
      ],
      answer: 1,
      explanation: "MDC зберігається в ThreadLocal; потоки пулу перевикористовуються, тож контекст треба прибирати явно."
    },
    {
      question: "Навіщо в Dockerfile копіювати pom.xml і завантажувати залежності окремим кроком перед COPY src?",
      options: [
        "Так менший образ",
        "Шар із залежностями кешується і перезбирається лише при зміні pom.xml; зміни в коді не змушують знову завантажувати всі бібліотеки",
        "Maven не працює без цього",
        "Щоб уникнути проблем з правами доступу"
      ],
      answer: 1,
      explanation: "Docker кешує шари за вмістом вхідних файлів: що рідше змінюється — те раніше в Dockerfile."
    }
  ]
};
