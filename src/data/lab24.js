export const lab24 = {
  id: "Lab24",
  title: "Лабораторна 24: Синхронізація — диспетчерська аеропорту",
  description: "Модель пам'яті Java і видимість, volatile, атомарні класи, compare-and-set, LongAdder і VarHandle, lock-free стек; synchronized, ReentrantLock, реентерабельність, взаємні блокування та їх виявлення, спін-замок і блокування між процесами; Semaphore, ReentrantReadWriteLock і StampedLock; wait/notify, CountDownLatch, CyclicBarrier, Phaser, Exchanger і LockSupport; ConcurrentHashMap, CopyOnWriteArrayList, BlockingQueue, DelayQueue і TransferQueue.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 12.1 «Вступ», 12.2 «Ексклюзивне блокування», 12.3 «Неексклюзивне блокування», 12.4 «Сигналізація», 12.5 «Потокобезпечні колекції» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Модель пам'яті й атомарні операції (2 б.)",
      content: `
### 1.1. VisibilityBug

Головний потік через 1 с ставить \`stop = true\`, робочий крутить \`while (!stop) counter++;\`.

| Варіант | Як запустити | Очікується |
| --- | --- | --- |
| без \`volatile\` | у робочому потоці, \`join(3000)\` | потік **не** завершився — друк \`still running after 3 s\` |
| \`volatile boolean stop\` | те саме | \`stopped after ~1 s\` |
| \`AtomicBoolean stop\` | те саме | \`stopped after ~1 s\` |

Перший варіант запускайте без \`-Xint\`: зависання з'являється, коли JIT виносить читання \`stop\` з циклу.

### 1.2. Counters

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

### 1.3. TicketIds — CAS

Генератор номерів квитків \`LO-0001\`, \`LO-0002\`, ... з **обнуленням щодоби**:

* стан — \`AtomicReference<State>\`, \`record State(LocalDate day, int seq)\`;
* оновлення через \`compareAndSet\` у циклі (або \`updateAndGet\`);
* дату передає \`Clock\`, щоб тест міг «перегорнути» добу.

Тест: 8 потоків × 10 000 номерів → усі унікальні; після зміни дня нумерація знову з \`0001\`.

### 1.4. LockFreeStack

Стек Трайбера \`LockFreeStack<T>\` на \`AtomicReference<Node<T>>\`: \`push\`, \`pop\` (повертає \`Optional<T>\`), без жодного замка.

Тест: 4 потоки по 1 млн \`push\`, потім 4 потоки \`pop\` — жоден елемент не загублений і не продубльований.
`
    },
    {
      title: "Етап 2: Ексклюзивне блокування (3 б.)",
      content: `
### 2.1. Gate і Transfers — взаємне блокування

\`Gate\` має \`id\` і кількість пасажирів. \`Transfers.move(Gate from, Gate to, int pax)\`.

1. **Наївно:** \`synchronized (from) { synchronized (to) { ... } }\`. Два потоки одночасно переводять \`A → B\` і \`B → A\` у циклі — програма зависає.
2. **Сторож:** потік раз на секунду викликає \`ManagementFactory.getThreadMXBean().findDeadlockedThreads()\` і друкує учасників і замки, яких вони чекають.
3. **Виправлення 1:** впорядкування замків за \`id\`.
4. **Виправлення 2:** \`ReentrantLock.tryLock(timeout)\` для обох гейтів з відкатом і випадковою паузою перед повтором.

Інваріант (тест для обох виправлень): загальна кількість пасажирів на всіх гейтах після 1 млн переведень не змінилась.

### 2.2. Приватний замок і реентерабельність

* \`Gate\` синхронізується на приватному \`final Object lock\`, а не на \`this\`.
* \`synchronized\`-метод викликає інший \`synchronized\`-метод того ж об'єкта — без зависання.
* Для \`ReentrantLock\` надрукуйте \`getHoldCount()\` на кожному рівні вкладеності.

### 2.3. LockBench

Програма з \`main\` друкує таблицю для 8 потоків:

| Замок | Критична секція | Що виміряти |
| --- | --- | --- |
| \`ReentrantLock(false)\` / \`ReentrantLock(true)\` | інкремент | операцій/с і максимальний час очікування одного потоку |
| \`SpinLock\` / \`ReentrantLock\` | інкремент | операцій/с |
| \`SpinLock\` / \`ReentrantLock\` | 1 мс роботи | операцій/с і завантаження CPU (\`OperatingSystemMXBean.getProcessCpuLoad()\`) |

\`SpinLock\` — на \`AtomicBoolean\` з \`Thread.onSpinWait()\`.

### 2.4. DispatcherLock — блокування між процесами

Диспетчерська працює лише в **одному** екземплярі:

* при старті — \`FileChannel.tryLock()\` на \`airport.lock\`;
* другий запуск друкує \`another dispatcher is running\` і завершується з кодом 1;
* замок звільняється при завершенні (try-with-resources).
`
    },
    {
      title: "Етап 3: Неексклюзивне блокування (2 б.)",
      content: `
### 3.1. Runways — Semaphore

3 злітно-посадкові смуги, 20 літаків-потоків:

* посадка — \`tryAcquire(2, SECONDS)\`;
* смуги немає → літак іде «на друге коло» (друкує \`holding\`) і пробує знову;
* смуга звільняється у \`finally\`.

Тести:

| Тест | Що перевірити |
| --- | --- |
| \`atMostThree()\` | максимальна кількість літаків на смугах одночасно — 3 |
| \`releaseOnException()\` | літак, посадка якого кидає виняток, усе одно звільняє смугу: після всіх посадок \`availablePermits() == 3\` |
| \`releaseFromAnotherThread()\` | \`release()\` з потоку, який не викликав \`acquire\`, дозволений (на відміну від \`unlock\` чужого \`ReentrantLock\` → \`IllegalMonitorStateException\`) |

### 3.2. DepartureBoard — читачі й записувачі

Табло \`Map<String, Flight>\`: 16 потоків-читачів і 1 записувач (диспетчер змінює статуси).

Три реалізації:

1. \`synchronized\`;
2. \`ReentrantReadWriteLock\`;
3. \`StampedLock\` з **оптимістичним читанням**: \`tryOptimisticRead\` → читання → \`validate\`, інакше — \`readLock\`.

\`BoardBench\` (\`main\`) друкує пропускну здатність читачів і записувача для кожної реалізації.

Тест \`noUpgrade()\`: у \`ReentrantReadWriteLock\` спроба взяти write-замок, тримаючи read-замок, не вдається (\`tryLock(100, MILLISECONDS) == false\`); а пониження write → read (взяти read, потім відпустити write) працює.
`
    },
    {
      title: "Етап 4: Сигналізація і потокобезпечні колекції (3 б.)",
      content: `
### 4.1. BaggageBelt — обмежений буфер

Буфер на 10 валіз: 3 вантажники кладуть, 5 пасажирів забирають.

| Версія | Механізм |
| --- | --- |
| 1 | \`wait\`/\`notifyAll\` у циклі \`while\`, без \`java.util.concurrent\` |
| 2 | \`ReentrantLock\` з двома \`Condition\`: \`notFull\`, \`notEmpty\` |
| 3 | \`ArrayBlockingQueue\` |

Тест для кожної версії: 10 000 валіз — кожна забрана рівно один раз, у буфері ніколи не більше 10.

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

### 4.3. Потокобезпечні колекції

| Клас | Вимоги |
| --- | --- |
| \`PassengerStats\` | \`ConcurrentHashMap<String, LongAdder>\` пасажирів за напрямком: \`computeIfAbsent(dest, k -> new LongAdder()).increment()\`; топ-5 через \`forEach\`/\`reduce\` з порогом паралелізму |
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
`
    }
  ],
  quiz: [
    {
      question: "Чому volatile int count; count++ з кількох потоків усе одно губить оновлення?",
      options: [
        "volatile вимикає кеш процесора",
        "volatile гарантує видимість і впорядкування, але count++ — це три дії (читання, додавання, запис), між якими може втрутитися інший потік",
        "volatile працює лише для boolean",
        "JIT ігнорує volatile для int"
      ],
      answer: 1,
      explanation: "Для атомарного read-modify-write потрібні synchronized, AtomicXxx, LongAdder або VarHandle."
    },
    {
      question: "Як найпростіше усунути взаємне блокування при переказі між двома гейтами, кожен з яких має свій замок?",
      options: [
        "Додати Thread.sleep між захопленням замків",
        "Завжди захоплювати замки в одному глобальному порядку (наприклад, за id), незалежно від напрямку переказу",
        "Зробити методи static",
        "Використати volatile поля"
      ],
      answer: 1,
      explanation: "Взаємне блокування потребує циклу очікування; єдиний порядок захоплення його унеможливлює."
    },
    {
      question: "Чому wait() викликають у циклі while (умова) wait();, а не в if?",
      options: [
        "Так коротше",
        "Потік може прокинутися хибно або після того, як інший потік уже змінив стан; умову треба перевіряти знову",
        "if не компілюється разом з wait",
        "while звільняє монітор, а if — ні"
      ],
      answer: 1,
      explanation: "Хибні пробудження і notifyAll для кількох очікувачів роблять повторну перевірку обов'язковою."
    }
  ]
};
