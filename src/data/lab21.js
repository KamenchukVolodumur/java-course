export const lab21 = {
  id: "Lab21",
  title: "Лабораторна 21: Конкурентність — агрегатор цін авіаквитків",
  description: "Потоки, стани, daemon-потоки, переривання й обробники винятків; виконавці, Future, invokeAll/invokeAny, скасування, коректне завершення пулу і задачі за розкладом; композиція CompletableFuture, тайм-аути, обробка винятків і результати в порядку завершення; потік UI і власний цикл подій; віртуальні потоки, семафор і закріплення; паралельні потоки й Fork/Join; виробник-споживач і Flow API зі зворотним тиском.",
  sections: [
    {
      title: "Перед початком",
      content: `
Агрегатор опитує кількох «постачальників» квитків, кожен з яких відповідає повільно й іноді з помилкою, і збирає найкращі пропозиції. Одну й ту саму задачу ви розв'яжете чотирма поколіннями інструментів: від голих \`Thread\` до \`CompletableFuture\`, віртуальних потоків і Flow API.

\`\`\`text
src/main/java/pl/mini/flights/
├── FlightsDemo.java
├── model/      Query, Offer, Currency
├── provider/   FlightProvider, SimulatedProvider (надано нижче), RateService
├── threads/    ThreadedSearch, Spinner
├── executors/  ExecutorSearch, PriceWatch
├── async/      AsyncSearch, UiThread, EventLoop
├── vthreads/   LoadTest
├── parallel/   OfferStats, MinPriceTask
└── stream/     OfferPublisher, PrintingSubscriber, Pipeline
\`\`\`

### Наданий симулятор

\`\`\`java
public record Offer(String provider, String flight, BigDecimal price, Currency currency, int seats) { }

public final class SimulatedProvider implements FlightProvider {
    private final String name; private final long latencyMs; private final double failureRate;
    private final Random random;

    public SimulatedProvider(String name, long latencyMs, double failureRate, long seed) { ... }

    @Override
    public List<Offer> search(Query q) throws InterruptedException {
        Thread.sleep(latencyMs + random.nextInt((int) Math.max(1, latencyMs / 2)));   // реагує на interrupt
        if (random.nextDouble() < failureRate) throw new IllegalStateException(name + " is down");
        return generateOffers(q);                                                       // 3–8 пропозицій
    }
}
\`\`\`

Використовуйте 5 постачальників із затримками 200–1500 мс і ймовірністю збою 0–0.3.

### Правила

* Кожен пул потоків, створений вами, коректно завершується (\`shutdown\`/\`awaitTermination\` або try-with-resources для \`ExecutorService\` з Java 19+).
* \`InterruptedException\` ніколи не «ковтається»: або прокидайте далі, або відновлюйте прапорець \`Thread.currentThread().interrupt()\`.
* Потокам дайте осмислені імена — їх видно в дампах потоків і логах.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
try (var pool = Executors.newFixedThreadPool(4)) {                     // Java 19+: close() = shutdown + await
    Future<List<Offer>> f = pool.submit(() -> provider.search(q));
    List<Offer> offers = f.get(2, TimeUnit.SECONDS);                     // ExecutionException / TimeoutException
}
\`\`\`

\`\`\`java
CompletableFuture<List<Offer>> cf = CompletableFuture
        .supplyAsync(() -> call(provider, q), io)
        .completeOnTimeout(List.of(), 1, TimeUnit.SECONDS)
        .exceptionally(ex -> List.of());
\`\`\`

\`\`\`java
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    IntStream.range(0, 10_000).forEach(i -> exec.submit(() -> search(i)));
}
\`\`\`
`
    },
    {
      title: "Етап 1: Потоки",
      content: `
### 1.1. ThreadedSearch

\`List<Offer> search(Query q, Duration timeout)\` опитує всіх постачальників паралельно і повертає пропозиції тих, хто відповів за \`timeout\`; відповіді тих, хто не встиг або впав, у результат не потрапляють. Реалізація:

1. створює **по одному \`Thread\` на постачальника**;
2. складає результати в потокобезпечний список (\`Collections.synchronizedList\` або \`synchronized\`-блок);
3. чекає через \`join(залишок часу)\`;
4. тих, хто не встиг, перериває (\`interrupt()\`) і переконується, що потік завершився.

\`UncaughtExceptionHandler\` друкує \`provider X failed: ...\` — збій одного постачальника не впливає на інших.

**Матеріал:** [Потоки → Створення потоків](#09-threads/sec-1) · [Потоки → Очікування і призупинення](#09-threads/sec-2) · [Потоки → Винятки в потоках](#09-threads/sec-5)

### 1.2. Spinner — daemon-потік

Поки йде пошук, daemon-потік щосекунди друкує \`.\` і не заважає JVM завершитися.

**Матеріал:** [Потоки → Звичайні та daemon-потоки](#09-threads/sec-3) · [Потоки → Переривання](#09-threads/sec-6)

### 1.3. Демонстрації у FlightsDemo

**Стани потоку.** Надрукуйте \`getState()\` потоку-постачальника в чотири моменти:

\`\`\`text
before start: NEW
after start:  RUNNABLE
in sleep:     TIMED_WAITING
after join:   TERMINATED
\`\`\`

Додайте ще два потоки: один чекає на зайнятий \`synchronized\`-монітор (\`BLOCKED\`), другий — на \`join()\` без тайм-ауту (\`WAITING\`).

**Гонитва.** Запустіть пошук 100 разів, додаючи результати у звичайний \`ArrayList\` без синхронізації, і надрукуйте статистику:

\`\`\`text
runs: 100, wrong count: 37, exceptions: 4 (ArrayIndexOutOfBoundsException)
\`\`\`

Потім той самий експеримент із синхронізованим списком — \`wrong count: 0\`.

**Матеріал:** [Потоки → Стани потоку](#09-threads/sec-2-h0) · [Потоки → Потокобезпечність і синхронізація](#09-threads/sec-4)
`
    },
    {
      title: "Етап 2: Виконавці й Future",
      content: `
### 2.1. ExecutorSearch

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`List<Offer> searchAll(Query q, Duration timeout)\` | те саме, що \`ThreadedSearch.search\`: пропозиції всіх постачальників, що встигли за \`timeout\` | \`invokeAll(tasks, timeout)\` на \`newFixedThreadPool\`; для кожного \`Future\` розрізніть успіх, \`ExecutionException\` (розгорніть \`getCause()\`) і \`CancellationException\` (не встиг) |
| \`List<Offer> searchFastest(Query q)\` | пропозиції лише **одного** постачальника — того, хто першим відповів **успішно**; решта задач скасовується | \`invokeAny\` |
| \`static boolean shutdownGracefully(ExecutorService pool, Duration timeout)\` | зупиняє пул: дає задачам завершитися за \`timeout\`, а тих, хто не встиг, перериває; повертає \`true\`, якщо пул зрештою зупинився | \`shutdown\` → \`awaitTermination\` → \`shutdownNow\` → ще одне \`awaitTermination\`; прапорець переривання відновлюється |

**Матеріал:** [Виконавці й Future → Задачі й виконавці](#09-executors-futures/sec-0) · [Виконавці й Future → Отримання результату](#09-executors-futures/sec-2) · [Виконавці й Future → Кілька задач: invokeAll і invokeAny](#09-executors-futures/sec-4)

### 2.2. Скасування

Тест \`cancelInterrupts()\`:

1. запустіть повільного постачальника через \`submit\`;
2. через 300 мс викличте \`cancel(true)\`;
3. перевірте, що потік задачі отримав переривання (постачальник виставляє прапорець \`AtomicBoolean interrupted\`).

Тест \`cancelWithoutInterrupt()\`: те саме з \`cancel(false)\` — задача доходить до кінця, але \`future.isCancelled()\` — \`true\`.

**Матеріал:** [Виконавці й Future → Скасування](#09-executors-futures/sec-5) · [Потоки → Переривання](#09-threads/sec-6)

### 2.3. PriceWatch — задачі за розкладом

\`ScheduledExecutorService\` щосекунди перевіряє ціну рейсу й друкує зміни. Постачальник відповідає 700 мс.

| Варіант | Що надрукувати |
| --- | --- |
| \`scheduleAtFixedRate\` | час початку кожного з 5 запусків |
| \`scheduleWithFixedDelay\` | те саме |

Друк — у форматі \`run 3 at +2.0 s\`, щоб різниця між варіантами була видна.

Тест \`periodicTaskStopsAfterException()\`: задача, що кидає виняток на третьому запуску, більше не запускається, а \`future.get()\` кидає \`ExecutionException\`.

**Матеріал:** [Виконавці й Future → Задачі за розкладом](#09-executors-futures/sec-8)

### 2.4. Довга задача

Фонова переіндексація на 10 с не займає потік пулу — запустіть її в окремому іменованому потоці \`reindex\`.

**Матеріал:** [Виконавці й Future → Довгі задачі](#09-executors-futures/sec-7) · [Виконавці й Future → Завершення роботи пулу](#09-executors-futures/sec-6)
`
    },
    {
      title: "Етап 3: CompletableFuture і контекст виконання",
      content: `
### 3.1. AsyncSearch

\`CompletableFuture<List<Offer>> search(Query q)\` повертає майбутній результат одразу, не блокуючи викликача; коли всі постачальники відповіли (або вийшов їхній тайм-аут), він містить усі пропозиції, відсортовані за ціною:

* кожен постачальник — \`supplyAsync\` на **власному** виконавці \`io\` (не \`commonPool\`, бо задачі блокувальні);
* тайм-аут 1 с для кожного — \`completeOnTimeout(List.of(), ...)\`;
* збій — \`exceptionally\` з логом;
* усі разом — \`allOf(...).thenApply(...)\` → об'єднаний список, відсортований за ціною.

**Матеріал:** [Асинхронне програмування → CompletableFuture](#09-async-programming/sec-1) · [Асинхронне програмування → Паралельне виконання](#09-async-programming/sec-3) · [Асинхронне програмування → Очікування кількох задач](#09-async-programming/sec-4)

### 3.2. Композиція

| Задача | Оператор |
| --- | --- |
| перевести всі ціни в PLN через \`RateService.rate(from, to)\`, що повертає \`CompletableFuture<BigDecimal>\` | \`thenCompose\` |
| ціна першого рейсу + доступні місця з окремого запиту → \`record Quote(Offer offer, int seatsLeft)\` | \`thenCombine\` |
| друкувати відповідь кожного постачальника, щойно вона прийшла | \`thenAccept\` на кожному |
| «перша відповідь» | \`anyOf\` |
| тайм-аут усього пошуку | \`orTimeout(2, SECONDS)\` |

**Матеріал:** [Асинхронне програмування → Композиція етапів](#09-async-programming/sec-2) · [Асинхронне програмування → Винятки](#09-async-programming/sec-5)

### 3.3. Скасування

\`cancel(true)\` на загальному \`CompletableFuture\` **не** перериває запущені задачі. Додайте метод \`cancelAll()\`, який перериває всі запущені запити до постачальників: зберігайте \`Future\` пулу \`io\` і скасовуйте саме їх.

**Матеріал:** [Асинхронне програмування → Скасування](#09-async-programming/sec-7) · [Асинхронне програмування → Тайм-аути](#09-async-programming/sec-6)

### 3.4. Контекст виконання

* \`UiThread\` — однопотоковий виконавець з потоком \`ui\`. Друк результатів — **лише** в ньому: \`thenAcceptAsync(..., ui)\`.
* \`EventLoop\` — власний цикл подій: один потік по черзі виконує задачі, передані через \`post(Runnable)\`, у порядку надходження. Усередині — \`BlockingQueue<Runnable>\`, цикл \`take()\` → \`run()\`, зупинка «отруйною пігулкою».
* Перепишіть \`UiThread\` на \`EventLoop\` як \`Executor\` (\`loop::post\`).

**Матеріал:** [Контекст виконання → Продовження на заданому виконавці](#09-execution-context/sec-4) · [Контекст виконання → Однопотоковий виконавець](#09-execution-context/sec-2) · [Асинхронне програмування → Як виконуються продовження](#09-async-programming/sec-1-h0)

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`thenComposeVsThenApply()\` | \`thenApply\` з функцією, що повертає \`CompletableFuture\`, дає \`CompletableFuture<CompletableFuture<...>>\`; \`thenCompose\` — плаский результат |
| \`exceptionWrapping()\` | \`join()\` кидає \`CompletionException\`, \`get()\` — \`ExecutionException\`; \`getCause()\` в обох — оригінальний виняток |
| \`handleVsExceptionally()\` | \`handle\` викликається і при успіху, і при помилці; \`whenComplete\` не змінює результат |
| \`cancelDoesNotInterrupt()\` | після \`cancel(true)\` задача в пулі продовжує працювати; після \`cancelAll()\` — перервана |
| \`uiThread()\` | код у \`thenAcceptAsync(..., ui)\` бачить \`Thread.currentThread().getName()\` = \`ui\` |
| \`completedFutureRunsInCaller()\` | \`thenApply\` на вже завершеному майбутньому виконується в потоці, що викликає |
`
    },
    {
      title: "Етап 4: Віртуальні потоки, паралелізм, асинхронні послідовності",
      content: `
### 4.1. LoadTest — віртуальні потоки

10 000 пошуків (кожен ~200 мс «очікування») двома способами. Програма друкує таблицю:

\`\`\`text
executor                       time      peak platform threads
newFixedThreadPool(200)        10.4 s    215
newVirtualThreadPerTaskExecutor 0.4 s    25
\`\`\`

Пікову кількість потоків беріть з \`ThreadMXBean.getPeakThreadCount()\` (\`resetPeakThreadCount()\` між запусками).

**Матеріал:** [Віртуальні потоки → Створення](#09-virtual-threads/sec-1) · [Віртуальні потоки → Масштаб](#09-virtual-threads/sec-2)

### 4.2. Обмеження конкурентності

Постачальник витримує не більше 50 одночасних запитів — обмежте \`Semaphore(50)\`, а **не** пулом віртуальних потоків. Постачальник рахує максимальну кількість одночасних запитів; LoadTest друкує \`max concurrent: 50\`.

**Матеріал:** [Віртуальні потоки → Обмежуйте конкурентність семафором](#09-virtual-threads/sec-4-h1)

### 4.3. Закріплення (pinning)

1. Виконайте \`Thread.sleep\` всередині \`synchronized\`-блоку у віртуальному потоці.
2. Зафіксуйте закріплення через JFR-подію \`jdk.VirtualThreadPinned\` (або \`-Djdk.tracePinnedThreads=full\` на JDK 21–23).
3. Замініть \`synchronized\` на \`ReentrantLock\` — подій закріплення більше немає (на JDK 24+ їх немає в обох варіантах).

**Матеріал:** [Віртуальні потоки → Закріплення (pinning)](#09-virtual-threads/sec-4-h2)

### 4.4. ScopedValue

\`requestId\` для логів передавайте через \`ScopedValue\` (JDK 25; на 21–24 — preview з \`--enable-preview\`) замість \`ThreadLocal\`.

Бонус (preview): перепишіть \`AsyncSearch\` на \`StructuredTaskScope\` — «усі або нічого» і «перший успішний».

**Матеріал:** [Віртуальні потоки → ThreadLocal і ScopedValue](#09-virtual-threads/sec-4-h3)

### 4.5. Паралельні обчислення

| Задача | Вимоги |
| --- | --- |
| \`OfferStats\` | 5 млн згенерованих пропозицій: середня ціна, мінімум, гістограма за постачальником; друк часу \`stream()\` і \`parallelStream()\` |
| \`MinPriceTask extends RecursiveTask<Offer>\` | мінімум у масиві з порогом 10 000; запуск у \`ForkJoinPool\` |
| ранній вихід | **будь-яка** пропозиція дешевше 100 PLN через \`parallelStream().filter(...).findAny()\` |

Додайте до \`OfferStats\` рядки з **повільнішим** паралельним потоком: 1000 елементів і \`LinkedList\` на 5 млн елементів.

Тест \`nonAssociativeReduce()\`: \`reduce(BigDecimal.ZERO, (a, b) -> a.add(b).divide(TWO))\` дає різні результати послідовно і паралельно, а асоціативна \`reduce(ZERO, BigDecimal::add)\` — однакові.

**Матеріал:** [Паралельні обчислення → Паралельний цикл for](#09-parallel/sec-2) · [Паралельні обчислення → Fork/Join](#09-parallel/sec-5) · [Паралельні обчислення → Коли паралельність окуповується](#09-parallel/sec-6)

### 4.6. Виробник-споживач

Постачальники кладуть пропозиції в \`ArrayBlockingQueue<Offer>(100)\`, два споживачі обробляють. Завершення — «отруйна пігулка» на кожного споживача. Перевірка: кількість оброблених = кількості надісланих.

**Матеріал:** [Асинхронні послідовності → Виробник і споживач](#09-async-sequences/sec-1-h0)

### 4.7. Flow API

* \`OfferPublisher\` на основі \`SubmissionPublisher<Offer>\` публікує пропозиції в міру надходження.
* \`PrintingSubscriber\` запитує по 5 елементів (\`request(5)\`), обробляє з затримкою (повільний споживач) і **скасовує** підписку після 20 пропозицій (\`subscription.cancel()\`).
* Повільний підписник з буфером 4: публікація через \`offer(item, 100, MILLISECONDS, onDrop)\`; \`onDrop\` рахує відкинуті елементи, програма друкує \`dropped: N\`.

Бонус: власний \`Flow.Publisher<LocalTime>\`, що генерує час відправлень і коректно дотримується \`request(n)\`.

Закомітьте, позначте тегом \`lab21\` і запуште.

**Матеріал:** [Асинхронні послідовності → Flow API](#09-async-sequences/sec-2) · [Асинхронні послідовності → SubmissionPublisher](#09-async-sequences/sec-2-h0)
`
    }
  ]
};
