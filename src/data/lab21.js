export const lab21 = {
  id: "Lab21",
  title: "Лабораторна 21: Конкурентність — агрегатор цін авіаквитків",
  description: "Потоки, стани, daemon-потоки, переривання й обробники винятків; виконавці, Future, invokeAll/invokeAny, скасування, коректне завершення пулу і задачі за розкладом; композиція CompletableFuture, тайм-аути, обробка винятків і результати в порядку завершення; потік UI і власний цикл подій; віртуальні потоки, семафор і закріплення; паралельні потоки й Fork/Join; виробник-споживач і Flow API зі зворотним тиском.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 09.1 «Потоки», 09.2 «Виконавці й Future», 09.3 «Асинхронне програмування», 09.4 «Контекст виконання», 09.5 «Віртуальні потоки», 09.6 «Паралельні обчислення», 09.7 «Асинхронні послідовності» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Потоки (2 б.)",
      content: `
### 1.1. ThreadedSearch

\`List<Offer> search(Query q, Duration timeout)\`:

1. створює **по одному \`Thread\` на постачальника**;
2. складає результати в потокобезпечний список (\`Collections.synchronizedList\` або \`synchronized\`-блок);
3. чекає через \`join(залишок часу)\`;
4. тих, хто не встиг, перериває (\`interrupt()\`) і переконується, що потік завершився.

\`UncaughtExceptionHandler\` друкує \`provider X failed: ...\` — збій одного постачальника не впливає на інших.

### 1.2. Spinner — daemon-потік

Поки йде пошук, daemon-потік щосекунди друкує \`.\` і не заважає JVM завершитися.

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
`
    },
    {
      title: "Етап 2: Виконавці й Future (2 б.)",
      content: `
### 2.1. ExecutorSearch

| Метод | Вимоги |
| --- | --- |
| \`searchAll(Query q, Duration timeout)\` | \`invokeAll(tasks, timeout)\` на \`newFixedThreadPool\`; для кожного \`Future\` розрізніть успіх, \`ExecutionException\` (розгорніть \`getCause()\`) і \`CancellationException\` (не встиг) |
| \`searchFastest(Query q)\` | \`invokeAny\`: результат першого постачальника, який відповів **успішно**; решта задач скасовується |
| \`shutdownGracefully(ExecutorService, Duration)\` | \`shutdown\` → \`awaitTermination\` → \`shutdownNow\` → ще одне \`awaitTermination\`; прапорець переривання відновлюється |

### 2.2. Скасування

Тест \`cancelInterrupts()\`:

1. запустіть повільного постачальника через \`submit\`;
2. через 300 мс викличте \`cancel(true)\`;
3. перевірте, що потік задачі отримав переривання (постачальник виставляє прапорець \`AtomicBoolean interrupted\`).

Тест \`cancelWithoutInterrupt()\`: те саме з \`cancel(false)\` — задача доходить до кінця, але \`future.isCancelled()\` — \`true\`.

### 2.3. PriceWatch — задачі за розкладом

\`ScheduledExecutorService\` щосекунди перевіряє ціну рейсу й друкує зміни. Постачальник відповідає 700 мс.

| Варіант | Що надрукувати |
| --- | --- |
| \`scheduleAtFixedRate\` | час початку кожного з 5 запусків |
| \`scheduleWithFixedDelay\` | те саме |

Друк — у форматі \`run 3 at +2.0 s\`, щоб різниця між варіантами була видна.

Тест \`periodicTaskStopsAfterException()\`: задача, що кидає виняток на третьому запуску, більше не запускається, а \`future.get()\` кидає \`ExecutionException\`.

### 2.4. Довга задача

Фонова переіндексація на 10 с не займає потік пулу — запустіть її в окремому іменованому потоці \`reindex\`.
`
    },
    {
      title: "Етап 3: CompletableFuture і контекст виконання (3 б.)",
      content: `
### 3.1. AsyncSearch

\`CompletableFuture<List<Offer>> search(Query q)\`:

* кожен постачальник — \`supplyAsync\` на **власному** виконавці \`io\` (не \`commonPool\`, бо задачі блокувальні);
* тайм-аут 1 с для кожного — \`completeOnTimeout(List.of(), ...)\`;
* збій — \`exceptionally\` з логом;
* усі разом — \`allOf(...).thenApply(...)\` → об'єднаний список, відсортований за ціною.

### 3.2. Композиція

| Задача | Оператор |
| --- | --- |
| перевести всі ціни в PLN через \`RateService.rate(from, to)\`, що повертає \`CompletableFuture<BigDecimal>\` | \`thenCompose\` |
| ціна першого рейсу + доступні місця з окремого запиту → \`record Quote(Offer offer, int seatsLeft)\` | \`thenCombine\` |
| друкувати відповідь кожного постачальника, щойно вона прийшла | \`thenAccept\` на кожному |
| «перша відповідь» | \`anyOf\` |
| тайм-аут усього пошуку | \`orTimeout(2, SECONDS)\` |

### 3.3. Скасування

\`cancel(true)\` на загальному \`CompletableFuture\` **не** перериває запущені задачі. Додайте метод \`cancelAll()\`, який зберігає \`Future\` пулу \`io\` і скасовує саме їх.

### 3.4. Контекст виконання

* \`UiThread\` — однопотоковий виконавець з потоком \`ui\`. Друк результатів — **лише** в ньому: \`thenAcceptAsync(..., ui)\`.
* \`EventLoop\` — власний цикл подій: \`BlockingQueue<Runnable>\`, \`post(Runnable)\`, цикл \`take()\` → \`run()\`, зупинка «отруйною пігулкою».
* Перепишіть \`UiThread\` на \`EventLoop\` як \`Executor\` (\`loop::post\`).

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
      title: "Етап 4: Віртуальні потоки, паралелізм, асинхронні послідовності (3 б.)",
      content: `
### 4.1. LoadTest — віртуальні потоки

10 000 пошуків (кожен ~200 мс «очікування») двома способами. Програма друкує таблицю:

\`\`\`text
executor                       time      peak platform threads
newFixedThreadPool(200)        10.4 s    215
newVirtualThreadPerTaskExecutor 0.4 s    25
\`\`\`

Пікову кількість потоків беріть з \`ThreadMXBean.getPeakThreadCount()\` (\`resetPeakThreadCount()\` між запусками).

### 4.2. Обмеження конкурентності

Постачальник витримує не більше 50 одночасних запитів — обмежте \`Semaphore(50)\`, а **не** пулом віртуальних потоків. Постачальник рахує максимальну кількість одночасних запитів; LoadTest друкує \`max concurrent: 50\`.

### 4.3. Закріплення (pinning)

1. Виконайте \`Thread.sleep\` всередині \`synchronized\`-блоку у віртуальному потоці.
2. Зафіксуйте закріплення через JFR-подію \`jdk.VirtualThreadPinned\` (або \`-Djdk.tracePinnedThreads=full\` на JDK 21–23).
3. Замініть \`synchronized\` на \`ReentrantLock\` — подій закріплення більше немає (на JDK 24+ їх немає в обох варіантах).

### 4.4. ScopedValue

\`requestId\` для логів передавайте через \`ScopedValue\` (JDK 25; на 21–24 — preview з \`--enable-preview\`) замість \`ThreadLocal\`.

Бонус (preview): перепишіть \`AsyncSearch\` на \`StructuredTaskScope\` — «усі або нічого» і «перший успішний».

### 4.5. Паралельні обчислення

| Задача | Вимоги |
| --- | --- |
| \`OfferStats\` | 5 млн згенерованих пропозицій: середня ціна, мінімум, гістограма за постачальником; друк часу \`stream()\` і \`parallelStream()\` |
| \`MinPriceTask extends RecursiveTask<Offer>\` | мінімум у масиві з порогом 10 000; запуск у \`ForkJoinPool\` |
| ранній вихід | **будь-яка** пропозиція дешевше 100 PLN через \`parallelStream().filter(...).findAny()\` |

Додайте до \`OfferStats\` рядки з **повільнішим** паралельним потоком: 1000 елементів і \`LinkedList\` на 5 млн елементів.

Тест \`nonAssociativeReduce()\`: \`reduce(BigDecimal.ZERO, (a, b) -> a.add(b).divide(TWO))\` дає різні результати послідовно і паралельно, а асоціативна \`reduce(ZERO, BigDecimal::add)\` — однакові.

### 4.6. Виробник-споживач

Постачальники кладуть пропозиції в \`ArrayBlockingQueue<Offer>(100)\`, два споживачі обробляють. Завершення — «отруйна пігулка» на кожного споживача. Перевірка: кількість оброблених = кількості надісланих.

### 4.7. Flow API

* \`OfferPublisher\` на основі \`SubmissionPublisher<Offer>\` публікує пропозиції в міру надходження.
* \`PrintingSubscriber\` запитує по 5 елементів (\`request(5)\`), обробляє з затримкою (повільний споживач) і **скасовує** підписку після 20 пропозицій (\`subscription.cancel()\`).
* Повільний підписник з буфером 4: публікація через \`offer(item, 100, MILLISECONDS, onDrop)\`; \`onDrop\` рахує відкинуті елементи, програма друкує \`dropped: N\`.

Бонус: власний \`Flow.Publisher<LocalTime>\`, що генерує час відправлень і коректно дотримується \`request(n)\`.

Закомітьте, позначте тегом \`lab21\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Чому блокувальні виклики постачальників не варто виконувати в ForkJoinPool.commonPool() через supplyAsync без виконавця?",
      options: [
        "commonPool не підтримує CompletableFuture",
        "commonPool має небагато потоків (≈ кількість ядер) і спільний для всього застосунку; блокувальні задачі його вичерпають і загальмують інші обчислення",
        "У commonPool не можна кидати винятки",
        "commonPool створює daemon-потоки, які не можна переривати"
      ],
      answer: 1,
      explanation: "Для введення-виведення передають власний виконавець (або віртуальні потоки)."
    },
    {
      question: "Функція rate(...) повертає CompletableFuture<BigDecimal>. Що отримаємо з cf.thenApply(o -> rate(o.currency()))?",
      options: [
        "CompletableFuture<BigDecimal>",
        "CompletableFuture<CompletableFuture<BigDecimal>> — вкладене майбутнє; для «сплющення» потрібен thenCompose",
        "Помилку компіляції",
        "BigDecimal"
      ],
      answer: 1,
      explanation: "thenCompose — аналог flatMap для CompletableFuture."
    },
    {
      question: "Як обмежити кількість одночасних запитів до постачальника, якщо задачі виконуються у віртуальних потоках?",
      options: [
        "Створити пул із 50 віртуальних потоків",
        "Семафором: Semaphore(50).acquire() перед запитом і release() у finally — віртуальні потоки дешеві, обмежують ресурс, а не потоки",
        "Thread.setPriority",
        "Ніяк, віртуальні потоки не можна обмежити"
      ],
      answer: 1,
      explanation: "Віртуальні потоки не пулять; обмеження конкурентності — задача семафора."
    }
  ]
};
