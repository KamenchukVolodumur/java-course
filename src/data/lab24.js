export const lab24 = {
  id: "Lab24",
  title: "Лабораторна 24: Синхронізація — диспетчерська аеропорту",
  description: "Модель пам'яті Java і видимість, volatile, атомарні класи, compare-and-set, LongAdder і VarHandle, lock-free стек; synchronized, ReentrantLock, реентерабельність, взаємні блокування та їх виявлення, спін-замок і блокування між процесами; Semaphore, ReentrantReadWriteLock і StampedLock; wait/notify, CountDownLatch, CyclicBarrier, Phaser, Exchanger і LockSupport; ConcurrentHashMap, CopyOnWriteArrayList, BlockingQueue, DelayQueue і TransferQueue.",
  sections: [
    {
      title: "Перед початком",
      content: `
Аеропорт — природна система з обмеженими ресурсами й координацією: злітні смуги, гейти, табло вильотів, багажна стрічка, посадка групами. Кожен його вузол — окремий примітив синхронізації. У лабораторній 08 (біржовий стакан) ви вже використовували частину з них; тут — **весь** розділ, і для кожного примітива ви напишете демонстрацію, яка ламається без нього.

\`\`\`text
src/main/java/pl/mini/airport/
├── AirportDemo.java
├── memory/     VisibilityBug, Counters, TicketIds, LockFreeStack
├── locks/      Gate, Transfers, SpinLock, DispatcherLock
├── shared/     Runways, DepartureBoard
├── signals/    BaggageBelt, Boarding, PreFlight, FlightPhases, CrewHandover, Parker
└── collections/ PassengerStats, Listeners, Departures
\`\`\`

### Правила

* Кожен експеримент запускайте кілька разів: помилки конкурентності недетерміновані.
* Кожен «зламаний» варіант лишається в коді поруч із виправленим: демонстрація друкує, що саме пішло не так.
* Для вимірювань — щонайменше 5 повторів, береться медіана. Ще краще — JMH (не обов'язково).
* Жодних \`Thread.sleep\` для «синхронізації» — лише для імітації роботи.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
private volatile boolean running = true;          // видимість без атомарності
private final AtomicLong ids = new AtomicLong();  // атомарний інкремент
long next;
do { long cur = state.get(); next = f(cur); } while (!state.compareAndSet(cur, next));   // CAS-цикл
\`\`\`

\`\`\`java
if (lock.tryLock(50, TimeUnit.MILLISECONDS)) {
    try { ... } finally { lock.unlock(); }
}
\`\`\`

\`\`\`java
synchronized (this) {
    while (queue.isEmpty()) wait();               // while, не if: хибні пробудження
    ...
    notifyAll();
}
\`\`\`
`
    },
    {
      title: "Етап 1: Модель пам'яті й атомарні операції",
      content: `
### 1.1. VisibilityBug

Головний потік через 1 с ставить \`stop = true\`, робочий крутить \`while (!stop) counter++;\`.

| Варіант | Як запустити | Очікується |
| --- | --- | --- |
| без \`volatile\` | у робочому потоці, \`join(3000)\` | потік **не** завершився — друк \`still running after 3 s\` |
| \`volatile boolean stop\` | те саме | \`stopped after ~1 s\` |
| \`AtomicBoolean stop\` | те саме | \`stopped after ~1 s\` |

Перший варіант запускайте без \`-Xint\`: зависання з'являється, коли JIT виносить читання \`stop\` з циклу.

**Матеріал:** [Синхронізація → Модель пам'яті Java](#12-introduction/sec-2) · [Синхронізація → volatile](#12-introduction/sec-3)

### 1.2. Counters

\`static long Counters.run(Variant variant, int threads, int perThread)\` запускає \`threads\` потоків, кожен з яких \`perThread\` разів збільшує спільний лічильник способом \`variant\`, чекає на всіх і повертає підсумкове значення лічильника (правильне — \`threads × perThread\`).

8 потоків × 10 млн інкрементів спільного лічильника. Програма друкує таблицю (медіана 5 запусків):

\`\`\`text
variant                 result      expected    time
int count++             31457280    80000000    120 ms
volatile int count++    ...
synchronized            80000000    80000000    ...
AtomicLong              ...
LongAdder               ...
VarHandle.getAndAdd     ...
\`\`\`

Додайте рядок \`LongAdder + sum() after each increment\`, де після кожного інкременту читається \`sum()\`, — він має бути помітно повільнішим.

**Матеріал:** [Синхронізація → Атомарні класи](#12-introduction/sec-5-h0) · [Синхронізація → LongAdder](#12-introduction/sec-5-h2)

### 1.3. TicketIds — CAS

Генератор номерів квитків з **обнуленням щодоби**: кожен виклик \`String next()\` повертає наступний номер дня — \`LO-0001\`, \`LO-0002\`, …; першого виклику в новий день нумерація починається знову з \`LO-0001\`. Безпечний для багатьох потоків: два виклики ніколи не отримують однаковий номер.

* стан — \`AtomicReference<State>\`, \`record State(LocalDate day, int seq)\`;
* оновлення через \`compareAndSet\` у циклі (або \`updateAndGet\`);
* поточну дату дає \`Supplier<LocalDate> today\` з конструктора, щоб тест міг «перегорнути» добу.

Тест: 8 потоків × 10 000 номерів → усі унікальні; після зміни дня нумерація знову з \`0001\`.

**Матеріал:** [Синхронізація → Compare-and-set](#12-introduction/sec-5-h1)

### 1.4. LockFreeStack

Стек Трайбера \`LockFreeStack<T>\` на \`AtomicReference<Node<T>>\`, без жодного замка: \`push(T)\` кладе елемент на вершину, \`Optional<T> pop()\` знімає й повертає верхній елемент (порожній стек → \`Optional.empty()\`).

Тест: 4 потоки по 1 млн \`push\`, потім 4 потоки \`pop\` — жоден елемент не загублений і не продубльований.

**Матеріал:** [Синхронізація → Compare-and-set](#12-introduction/sec-5-h1) · [Синхронізація → VarHandle](#12-introduction/sec-5-h3)
`
    },
    {
      title: "Етап 2: Ексклюзивне блокування",
      content: `
### 2.1. Gate і Transfers — взаємне блокування

\`Gate\` має \`id\` і кількість пасажирів. Методи \`Transfers\` переводять \`pax\` пасажирів з гейта \`from\` на гейт \`to\`: \`from\` втрачає \`pax\`, \`to\` отримує \`pax\`, і ніхто інший не бачить проміжного стану. Три версії: \`moveNaive\` (надано), \`moveOrdered\`, \`moveTryLock\`.

1. **Наївно:** \`synchronized (from) { synchronized (to) { ... } }\`. Два потоки одночасно переводять \`A → B\` і \`B → A\` у циклі — програма зависає.
2. **Сторож:** потік раз на секунду викликає \`ManagementFactory.getThreadMXBean().findDeadlockedThreads()\` і друкує учасників і замки, яких вони чекають.
3. **Виправлення 1:** впорядкування замків за \`id\`.
4. **Виправлення 2:** \`ReentrantLock.tryLock(timeout)\` для обох гейтів з відкатом і випадковою паузою перед повтором.

Інваріант (тест для обох виправлень): загальна кількість пасажирів на всіх гейтах після 1 млн переведень не змінилась.

**Матеріал:** [Ексклюзивне блокування → Взаємні блокування](#12-exclusive-locking/sec-3)

### 2.2. Приватний замок і реентерабельність

* \`Gate\` синхронізується на приватному \`final Object lock\`, а не на \`this\`.
* \`synchronized\`-метод викликає інший \`synchronized\`-метод того ж об'єкта — без зависання.
* Для \`ReentrantLock\` надрукуйте \`getHoldCount()\` на кожному рівні вкладеності.

**Матеріал:** [Ексклюзивне блокування → Вибір об'єкта-замка](#12-exclusive-locking/sec-1-h0) · [Ексклюзивне блокування → Реентерабельність](#12-exclusive-locking/sec-1-h1)

### 2.3. LockBench

Програма з \`main\` друкує таблицю для 8 потоків:

| Замок | Критична секція | Що виміряти |
| --- | --- | --- |
| \`ReentrantLock(false)\` / \`ReentrantLock(true)\` | інкремент | операцій/с і максимальний час очікування одного потоку |
| \`SpinLock\` / \`ReentrantLock\` | інкремент | операцій/с |
| \`SpinLock\` / \`ReentrantLock\` | 1 мс роботи | операцій/с і завантаження CPU (\`OperatingSystemMXBean.getProcessCpuLoad()\`) |

\`SpinLock\` — на \`AtomicBoolean\` з \`Thread.onSpinWait()\`.

**Матеріал:** [Ексклюзивне блокування → ReentrantLock](#12-exclusive-locking/sec-2) · [Ексклюзивне блокування → Активне очікування](#12-exclusive-locking/sec-4)

### 2.4. DispatcherLock — блокування між процесами

Диспетчерська працює лише в **одному** екземплярі:

* \`static Optional<DispatcherLock> tryAcquire(Path file)\` повертає замок, якщо жоден інший процес його не тримає, інакше \`Optional.empty()\`; \`close()\` звільняє замок;
* при старті — \`FileChannel.tryLock()\` на \`airport.lock\`;
* другий запуск друкує \`another dispatcher is running\` і завершується з кодом 1;
* замок звільняється при завершенні (try-with-resources).

**Матеріал:** [Ексклюзивне блокування → Блокування між процесами](#12-exclusive-locking/sec-5)
`
    },
    {
      title: "Етап 3: Неексклюзивне блокування",
      content: `
### 3.1. Runways — Semaphore

3 злітно-посадкові смуги, 20 літаків-потоків:

* \`boolean tryLand(Duration timeout, Runnable landing)\` — якщо смуга звільняється протягом \`timeout\`, виконує \`landing\`, звільняє смугу і повертає \`true\`; інакше повертає \`false\` (літак на другому колі);
* посадка — \`tryAcquire(2, SECONDS)\`;
* смуги немає → літак іде «на друге коло» (друкує \`holding\`) і пробує знову;
* смуга звільняється у \`finally\`.

Тести:

| Тест | Що перевірити |
| --- | --- |
| \`atMostThree()\` | максимальна кількість літаків на смугах одночасно — 3 |
| \`releaseOnException()\` | літак, посадка якого кидає виняток, усе одно звільняє смугу: після всіх посадок \`availablePermits() == 3\` |
| \`releaseFromAnotherThread()\` | \`release()\` з потоку, який не викликав \`acquire\`, дозволений (на відміну від \`unlock\` чужого \`ReentrantLock\` → \`IllegalMonitorStateException\`) |

**Матеріал:** [Неексклюзивне блокування → Semaphore](#12-shared-locking/sec-1)

### 3.2. DepartureBoard — читачі й записувачі

Табло \`Map<String, Flight>\`: 16 потоків-читачів і 1 записувач (диспетчер змінює статуси).

Три реалізації:

1. \`synchronized\`;
2. \`ReentrantReadWriteLock\`;
3. \`StampedLock\` з **оптимістичним читанням**: \`tryOptimisticRead\` → читання → \`validate\`, інакше — \`readLock\`.

\`BoardBench\` (\`main\`) друкує пропускну здатність читачів і записувача для кожної реалізації.

Тест \`noUpgrade()\`: у \`ReentrantReadWriteLock\` спроба взяти write-замок, тримаючи read-замок, не вдається (\`tryLock(100, MILLISECONDS) == false\`); а пониження write → read (взяти read, потім відпустити write) працює.

**Матеріал:** [Неексклюзивне блокування → ReentrantReadWriteLock](#12-shared-locking/sec-2) · [Неексклюзивне блокування → StampedLock](#12-shared-locking/sec-3)
`
    },
    {
      title: "Етап 4: Сигналізація і потокобезпечні колекції",
      content: `
### 4.1. BaggageBelt — обмежений буфер

Буфер на 10 валіз: 3 вантажники кладуть, 5 пасажирів забирають.

| Версія | Механізм |
| --- | --- |
| 1 | \`wait\`/\`notifyAll\` у циклі \`while\`, без \`java.util.concurrent\` |
| 2 | \`ReentrantLock\` з двома \`Condition\`: \`notFull\`, \`notEmpty\` |
| 3 | \`ArrayBlockingQueue\` |

Тест для кожної версії: 10 000 валіз — кожна забрана рівно один раз, у буфері ніколи не більше 10.

**Матеріал:** [Сигналізація → Обмежена черга: виробник і споживач](#12-signaling/sec-2) · [Сигналізація → wait і notify](#12-signaling/sec-1)

### 4.2. Координація підготовки рейсу

| Клас | Примітив | Поведінка |
| --- | --- | --- |
| \`PreFlight\` | \`CountDownLatch(3)\` | заправка, кейтеринг і прибирання завершуються до посадки; \`await(5, SECONDS)\` не дочекався → \`flight delayed\` |
| \`Boarding\` | \`CyclicBarrier(10, action)\` | пасажири проходять групами по 10; бар'єрна дія друкує \`group N boarded\` |
| \`FlightPhases\` | \`Phaser\` | фази \`BOARDING → TAXI → TAKEOFF → CRUISE\`; пасажири реєструються динамічно (\`register\`), той, що зійшов до вильоту, — \`arriveAndDeregister\`; \`onAdvance\` друкує фазу і завершує фазер після \`CRUISE\` |
| \`CrewHandover\` | \`Exchanger<Logbook>\` | екіпажі обмінюються журналами |
| \`Parker\` | \`LockSupport.park()\`/\`unpark(thread)\` | простий «будильник» |

Тести:

| Тест | Що перевірити |
| --- | --- |
| \`brokenBarrier()\` | переривання одного учасника → решта отримує \`BrokenBarrierException\` |
| \`unparkBeforePark()\` | \`unpark(t)\` до \`park()\` — потік не блокується |
| \`phaserDeregister()\` | пасажир, що зійшов, не затримує перехід до \`TAXI\` |

**Матеріал:** [Сигналізація → CountDownLatch](#12-signaling/sec-3) · [Сигналізація → CyclicBarrier](#12-signaling/sec-4) · [Сигналізація → Phaser](#12-signaling/sec-5)

### 4.3. Потокобезпечні колекції

| Клас | Вимоги |
| --- | --- |
| \`PassengerStats\` | кількість пасажирів за напрямком: \`record(dest)\` додає одного пасажира, \`count(dest)\` повертає кількість, \`top(n)\` — \`n\` напрямків з найбільшою кількістю (при рівності — за назвою). Усередині — \`ConcurrentHashMap<String, LongAdder>\`: \`computeIfAbsent(dest, k -> new LongAdder()).increment()\`; топ через \`forEach\`/\`reduce\` з порогом паралелізму |
| \`Listeners\` | підписники табло в \`CopyOnWriteArrayList\` |
| \`Departures\` | \`DelayQueue<ScheduledDeparture>\` (\`Delayed\`): диспетчер \`take()\`-ає рейси рівно в час вильоту (прискорений час) |
| дозвіл на зліт | \`LinkedTransferQueue.transfer(...)\` блокується, доки пілот не **прийме** дозвіл |

Тести:

| Тест | Що перевірити |
| --- | --- |
| \`computeIfAbsentIsAtomic()\` | 8 потоків × 100 000 інкрементів по 10 ключах через \`computeIfAbsent\` — сума точна |
| \`synchronizedMapIteration()\` | ітерування \`Collections.synchronizedMap\` під час запису з іншого потоку → \`ConcurrentModificationException\`; \`ConcurrentHashMap\` — без винятку |
| \`transferWaits()\` | \`transfer\` не повертається, доки споживач не викликав \`take\`; \`put\` повертається одразу |
| \`delayOrder()\` | рейси виходять з \`DelayQueue\` у порядку часу вильоту |

\`CheckThenAct\` (\`main\`): те саме через \`if (!map.containsKey(k)) map.put(k, new LongAdder())\`, 20 повторів — друкує, скільки інкрементів загублено в кожному.

\`ListenersBench\` (\`main\`): 1 млн додавань у \`CopyOnWriteArrayList\` і \`Collections.synchronizedList\` — друк часу обох.

Закомітьте, позначте тегом \`lab24\` і запуште.

**Матеріал:** [Потокобезпечні колекції → ConcurrentHashMap](#12-concurrent-collections/sec-2) · [Потокобезпечні колекції → Інші колекції](#12-concurrent-collections/sec-3) · [Потокобезпечні колекції → BlockingQueue](#12-concurrent-collections/sec-4)
`
    }
  ]
};
