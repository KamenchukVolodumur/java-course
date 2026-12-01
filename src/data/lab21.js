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
* Потокам дайте осмислені імена — це допоможе у питаннях ❓.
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
### ThreadedSearch

* \`List<Offer> search(Query q, Duration timeout)\` створює **по одному \`Thread\` на постачальника**, результати складає в потокобезпечний список (\`Collections.synchronizedList\` або \`synchronized\`-блок), чекає завершення через \`join(залишок часу)\`.
* Постачальників, які не встигли, переривайте (\`interrupt()\`), і переконайтеся, що потік справді завершився.
* Встановіть \`UncaughtExceptionHandler\`, що друкує \`provider X failed: ...\` — збій одного постачальника не має впливати на інших.

### Spinner — daemon-потік

* Поки йде пошук, daemon-потік щосекунди друкує \`.\`; він не повинен заважати JVM завершитися. ❓ Що станеться, якщо зробити його звичайним (не daemon) і не зупинити?

### Стани потоку

* ❓ Надрукуйте \`getState()\` одного потоку-постачальника до \`start()\`, одразу після, під час \`sleep\` і після \`join\`. Яким станом позначено потік, що чекає на \`synchronized\`-монітор, і яким — на \`join()\` без тайм-ауту?
* ❓ Перепишіть додавання в список **без** синхронізації (звичайний \`ArrayList\`) і запустіть 100 разів. Що відбувається з кількістю пропозицій і чому інколи вилітає \`ArrayIndexOutOfBoundsException\`?
`
    },
    {
      title: "Етап 2: Виконавці й Future (2 б.)",
      content: `
### ExecutorSearch

* \`searchAll(Query q, Duration timeout)\` — \`invokeAll(tasks, timeout)\` на \`newFixedThreadPool\`; для кожного \`Future\` розрізніть: успіх, \`ExecutionException\` (розгорніть \`getCause()\`), \`CancellationException\` (не встиг).
* \`searchFastest(Query q)\` — \`invokeAny\`: повертає результат першого постачальника, який відповів **успішно**. ❓ Що відбувається з рештою задач?
* Скасування: запустіть повільного постачальника через \`submit\`, викличте \`cancel(true)\` через 300 мс і покажіть, що потік отримав переривання. ❓ Чим \`cancel(false)\` відрізняється від \`cancel(true)\`?
* Завершення пулу — напишіть метод \`shutdownGracefully(ExecutorService, Duration)\` за класичним шаблоном \`shutdown\` → \`awaitTermination\` → \`shutdownNow\` → ще одне \`awaitTermination\`, з відновленням прапорця переривання.
* ❓ Чим відрізняються \`newFixedThreadPool\`, \`newCachedThreadPool\`, \`newSingleThreadExecutor\`, \`newWorkStealingPool\` і \`ForkJoinPool.commonPool()\`? Для якої задачі агрегатора ви оберете кожен?

### PriceWatch — задачі за розкладом

* \`ScheduledExecutorService\` щосекунди перевіряє ціну рейсу й друкує зміни. Зробіть варіанти \`scheduleAtFixedRate\` і \`scheduleWithFixedDelay\` з постачальником, який відповідає 700 мс. ❓ Як поводиться кожен варіант? Що станеться з періодичною задачею, якщо вона один раз кине виняток?
* Довга задача (фонова переіндексація на 10 с) не повинна займати потік пулу — запустіть її в окремому іменованому потоці.
`
    },
    {
      title: "Етап 3: CompletableFuture і контекст виконання (3 б.)",
      content: `
### AsyncSearch

* \`CompletableFuture<List<Offer>> search(Query q)\`:
  * кожен постачальник — \`supplyAsync\` на **власному** виконавці \`io\` (не \`commonPool\`, бо задачі блокувальні);
  * тайм-аут 1 с для кожного — \`completeOnTimeout(List.of(), ...)\`; збій — \`exceptionally\` з логом;
  * усі разом — \`allOf(...).thenApply(...)\` → об'єднаний список, відсортований за ціною.
* Конвертація валют: \`RateService.rate(Currency from, Currency to)\` повертає \`CompletableFuture<BigDecimal>\`. Переведіть усі ціни в PLN через \`thenCompose\` (не \`thenApply\`!). ❓ Що вийде з \`thenApply\`, якщо функція сама повертає \`CompletableFuture\`?
* \`thenCombine\`: ціна першого рейсу + доступні місця з окремого запиту → \`record Quote(Offer offer, int seatsLeft)\`.
* У порядку завершення: друкуйте відповідь кожного постачальника, щойно вона прийшла (\`thenAccept\` на кожному), а \`anyOf\` поверніть як «перша відповідь».
* \`orTimeout(2, SECONDS)\` для всього пошуку; ❓ як \`handle\` і \`whenComplete\` відрізняються від \`exceptionally\`? Яким винятком обгорнуто помилку в \`join()\` і \`get()\`?
* Скасування: \`cancel(true)\` на загальному \`CompletableFuture\` **не** перериває запущені задачі. ❓ Покажіть це і поясніть, як передати скасування постачальникам (наприклад, через збережені \`Future\` пулу).

### Контекст виконання

* \`UiThread\` — однопотоковий виконавець з потоком \`ui\`. Усе «оновлення інтерфейсу» (друк результатів) виконується **лише** в ньому: \`thenAcceptAsync(..., ui)\`. Додайте перевірку \`assert Thread.currentThread().getName().equals("ui")\`.
* ❓ У якому потоці виконується \`thenApply\`, якщо майбутнє вже завершене на момент виклику? А якщо ще ні?
* \`EventLoop\` — власний цикл подій: \`BlockingQueue<Runnable>\`, метод \`post(Runnable)\`, цикл \`take()\`→\`run()\`, зупинка «отруйною пігулкою». Перепишіть \`UiThread\` на \`EventLoop\` як \`Executor\` (\`loop::post\`).
`
    },
    {
      title: "Етап 4: Віртуальні потоки, паралелізм, асинхронні послідовності (3 б.)",
      content: `
### LoadTest — віртуальні потоки

* 10 000 пошуків (кожен ~200 мс «очікування») через \`newFixedThreadPool(200)\` і через \`newVirtualThreadPerTaskExecutor()\`. ❓ Заповніть таблицю часу й максимальної кількості платформних потоків (\`ThreadMXBean.getPeakThreadCount()\`).
* Постачальник витримує не більше 50 одночасних запитів — обмежте конкурентність \`Semaphore(50)\`, а **не** пулом віртуальних потоків. ❓ Чому віртуальні потоки не об'єднують у пули?
* Закріплення: виконайте \`Thread.sleep\` всередині \`synchronized\`-блоку у віртуальному потоці і перевірте через JFR-подію \`jdk.VirtualThreadPinned\` (або \`-Djdk.tracePinnedThreads=full\` на JDK 21–23). Замініть \`synchronized\` на \`ReentrantLock\`. ❓ Що змінилося в JDK 24 (JEP 491)?
* \`requestId\` для логів передавайте через \`ScopedValue\` (JDK 25; на 21–24 — preview з \`--enable-preview\`) замість \`ThreadLocal\`. ❓ Чому \`ThreadLocal\` погано поєднується з мільйоном віртуальних потоків?
* Бонус (preview): перепишіть \`AsyncSearch\` на \`StructuredTaskScope\` — «усі або нічого» і «перший успішний».

### Паралельні обчислення

* \`OfferStats\` — 5 млн згенерованих пропозицій: середня ціна, мінімум, гістограма за постачальником. Порівняйте \`stream()\` і \`parallelStream()\`. ❓ Коли паралельний потік **повільніший** (малий обсяг, \`LinkedList\`, \`sorted\`, \`forEachOrdered\`, блокування)?
* \`MinPriceTask extends RecursiveTask<Offer>\` — пошук мінімуму в масиві з порогом 10 000; запуск у \`ForkJoinPool\`. ❓ Як \`fork()\`/\`join()\` використовують work-stealing?
* Ранній вихід: знайдіть **будь-яку** пропозицію дешевше 100 PLN через \`parallelStream().filter(...).findAny()\` і поясніть різницю з \`findFirst()\`.
* ❓ Чому \`reduce(BigDecimal.ZERO, (a, b) -> a.add(b).divide(TWO))\` дає різні результати в паралельному режимі? Що таке асоціативність і чому вона обов'язкова?

### Асинхронні послідовності

* Виробник-споживач: постачальники кладуть пропозиції в \`ArrayBlockingQueue<Offer>(100)\`, два споживачі обробляють; завершення — «отруйна пігулка» на кожного споживача.
* Flow API: \`OfferPublisher\` на основі \`SubmissionPublisher<Offer>\` публікує пропозиції в міру надходження. \`PrintingSubscriber\` запитує по 5 елементів (\`request(5)\`), обробляє з затримкою (повільний споживач) і **скасовує** підписку після 20 пропозицій (\`subscription.cancel()\`).
* ❓ Що робить \`SubmissionPublisher.submit\`, коли буфер підписника заповнений? Чим \`offer(..., timeout, onDrop)\` відрізняється? Що таке зворотний тиск (backpressure) і навіщо він?
* Бонус: напишіть власний \`Flow.Publisher<LocalTime>\`, що генерує час відправлень, коректно дотримуючись \`request(n)\`.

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
