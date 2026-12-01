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
* \`ShortLink\` — record (\`id\`, \`code\`, \`url\`, \`createdAt\`, \`expiresAt\`, \`clicks\`); \`boolean isExpired(Clock clock)\`. Час завжди береться з інжектованого \`Clock\` — ❓ чому не \`LocalDateTime.now()\`?
* \`ShortenRequest\` — **Builder** з обов'язковим \`url\` і необов'язковими \`alias\`, \`ttl\`, \`owner\`. Валідація: URL з \`http\`/\`https\` (через \`URI\`), \`alias\` — \`[A-Za-z0-9_-]{3,32}\`.
* **Strategy** \`CodeGenerator\`: \`RandomCodeGenerator\` (7 символів base62, \`SecureRandom\`), \`SequentialCodeGenerator\` (лічильник → base62), \`HashCodeGenerator\` (перші символи SHA-256 від URL). **Factory** \`CodeGenerators.fromConfig(String name)\`.
* **ISP**: замість одного «товстого» репозиторію — \`LinkReader\` (\`findByCode\`), \`LinkWriter\` (\`save\`, \`delete\`), \`ClickRepository\`. **DIP**: \`LinkService\` залежить лише від інтерфейсів, отриманих через конструктор.
* **Decorator** \`CachingLinkReader implements LinkReader\` — обгортає будь-який \`LinkReader\` і кешує результати (LRU на 1000 записів); \`LinkService\` не знає про кеш.
* **Observer**: після кожного переходу \`LinkService\` сповіщає \`ClickListener\`-и (\`StatsListener\` рахує в пам'яті, \`ClickRecorder\` пише в \`ClickRepository\`); збій слухача не ламає редирект.
* ❓ У \`NOTES.md\` для кожного принципу SOLID вкажіть конкретний клас вашого проєкту, який його ілюструє, і приклад порушення, якого ви уникли. Поясніть, чому \`CodeGenerators\` не має бути Singleton зі змінюваним станом, і де в проєкті була б «over-engineering», якби ви додали ще один шар абстракції.
`
    },
    {
      title: "Етап 2: Тести (2 б.)",
      content: `
* **Base62** (алфавіт \`0-9A-Za-z\`) — \`@ParameterizedTest\` з \`@CsvSource\` (кодування і декодування, граничні значення \`0\`, \`Long.MAX_VALUE\`), \`assertThrows\` для некоректних символів.
* **LinkService** з **Mockito** (\`@ExtendWith(MockitoExtension.class)\`, \`@Mock\`, \`@InjectMocks\`):
  * \`when(...).thenReturn(...)\`, \`thenThrow(...)\` — для \`findByCode\`, конфлікту alias і збою БД;
  * \`verify(writer).save(any())\`, \`verify(writer, never()).save(any())\` для невалідного запиту, \`verifyNoMoreInteractions\`;
  * \`ArgumentCaptor<ShortLink>\` — перевірка, що збережене посилання має правильні \`code\`, \`expiresAt\` (з фіксованим \`Clock.fixed(...)\`);
  * \`spy\` на \`StatsListener\` — перевірка, що його викликано рівно один раз за перехід.
* ❓ Що ви свідомо **не** мокаєте (records, \`Clock\` — береться справжній \`Clock.fixed\`, \`Base62\`) і чому мок value-об'єктів — поганий знак?
* \`@Nested\` класи для сценаріїв (\`WhenAliasIsTaken\`, \`WhenLinkExpired\`), \`@DisplayName\`, назви тестів у стилі \`resolve_returns_410_when_link_expired\`.
* \`@TempDir\` — тест імпорту посилань з CSV-файлу; \`assertTimeout\` — генерування 100 000 кодів < 1 с.
* AssertJ: \`extracting\`, \`containsExactly\`, \`satisfies\`, \`hasMessageContaining\`.
* JaCoCo: звіт \`target/site/jacoco/index.html\`, правило \`check\` — **≥ 80 %** рядків для пакета \`service\`; збирання падає, якщо менше.
* ❓ Перевірте свої тести на FIRST. Який із них найповільніший і чому?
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

* \`JdbcLinkRepository implements LinkReader, LinkWriter\` — лише \`PreparedStatement\`, згенерований \`id\` через \`RETURN_GENERATED_KEYS\`, \`Optional\` для пошуку, порушення \`UNIQUE\` → доменний \`AliasTakenException\` (за \`SQLState\` \`23505\`).
* **SQL-ін'єкція**: інтеграційний тест шукає код \`x' OR '1'='1\` — результат порожній. ❓ Покажіть (у тесті з окремою «поганою» реалізацією), що з конкатенацією рядків цей запит повернув би всі посилання.
* **Транзакція** \`recordClick(code, referrer)\`: вставка в \`clicks\` + \`UPDATE links SET clicks = clicks + 1\` атомарно (\`setAutoCommit(false)\`, \`commit\`, \`rollback\` у \`catch\`). Тест: якщо друга операція падає — у \`clicks\` нічого не з'являється.
* **Пакетна вставка**: \`importCsv(Path)\` додає 10 000 посилань через \`addBatch\`/\`executeBatch\` у одній транзакції. ❓ Порівняйте час з поштучними вставками з \`autoCommit = true\`.
* **Звіт**: топ-10 посилань за переходами за останні 7 днів — \`JOIN\` + \`GROUP BY\` + \`ORDER BY\` + \`LIMIT\`, і кількість переходів по днях для одного посилання.
* **Пул з'єднань** HikariCP (\`maximumPoolSize = 10\`); \`DataSource\` інжектується в репозиторії. Інтеграційні тести — на H2 в режимі PostgreSQL (або Testcontainers з PostgreSQL — за бажанням).
* ❓ Коротко: що дали б JPA/Hibernate для цього проєкту і чим би ви заплатили? Яку проблему N+1 ви б отримали на звіті?
`
    },
    {
      title: "Етап 4: HTTP, логування, Docker (3 б.)",
      content: `
### REST API

* \`HttpApi\` на \`com.sun.net.httpserver.HttpServer\` з виконавцем на віртуальних потоках. JSON — Jackson (records, \`JavaTimeModule\`).

| Ситуація | Код |
| --- | --- |
| посилання створено | \`201\` + заголовок \`Location\` |
| редирект | \`302\` + \`Location\` (або \`301\` для «постійних» посилань — поясніть різницю для кешування) |
| невалідне тіло / URL | \`400\` |
| код не існує | \`404\` |
| посилання прострочене | \`410 Gone\` |
| alias зайнятий | \`409 Conflict\` |
| не \`application/json\` | \`415\` |
| неочікувана помилка | \`500\` без стек-трейсу в тілі |

* Єдиний формат помилки: \`{"error": "ALIAS_TAKEN", "message": "...", "requestId": "..."}\`.
* Наскрізний **e2e-тест** через \`java.net.http.HttpClient\` з \`followRedirects(Redirect.NEVER)\`: створити → перейти (перевірити \`302\` і \`Location\`) → отримати статистику → видалити → \`404\`.
* \`LinkChecker\` перед створенням перевіряє доступність цільового URL запитом \`HEAD\` з тайм-аутом 2 с і **повторними спробами** з експоненційною затримкою (100, 200, 400 мс) для \`429\`/\`503\`/тайм-аутів; \`Retry-After\` поважається.

### Логування

* SLF4J + Logback, \`logback.xml\` з консольним appender-ом і шаблоном з \`%X{requestId}\`.
* \`RequestIdFilter\` бере \`X-Request-Id\` з запиту або генерує новий, кладе в **MDC**, повертає в заголовку відповіді й **очищає MDC у \`finally\`** (❓ чому це критично з пулом/віртуальними потоками?).
* Рівні: \`INFO\` — створення й видалення посилань; \`DEBUG\` — кеш hit/miss; \`WARN\` — недоступний цільовий URL; \`ERROR\` — лише неочікувані винятки з об'єктом винятку останнім аргументом.
* **Не логуйте** повні URL з параметрами запиту (там бувають токени) — маскуйте query-рядок: \`https://example.com/path?***\`. ❓ Що ще не можна писати в логи?

### Docker

* **Багатоетапний** \`Dockerfile\`: етап \`build\` на \`maven:3.9-eclipse-temurin-21\` (спочатку \`COPY pom.xml\` + \`dependency:go-offline\` для кешування шару залежностей, потім \`COPY src\`), етап \`runtime\` на \`eclipse-temurin:21-jre\` з непривілейованим користувачем і \`ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]\`.
* ❓ Змініть один рядок коду й перезберіть образ — які шари взяті з кешу? Порівняйте розмір образу з одноетапним.
* \`docker-compose.yml\`: сервіси \`db\` (\`postgres:16\` з томом і \`healthcheck\` на \`pg_isready\`) і \`app\` (\`depends_on: db: condition: service_healthy\`, змінні \`DB_URL\`, \`DB_USER\`, \`DB_PASSWORD\`, \`CODE_GENERATOR\`, порт \`8080:8080\`). Паролі — у \`.env\` (не в репозиторії; закомітьте \`.env.example\`).
* \`docker compose up --build\` → e2e-сценарій з \`curl\` працює; \`docker compose down -v\` прибирає все.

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
