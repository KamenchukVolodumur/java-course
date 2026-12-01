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

* Кожен експеримент запускайте кілька разів: помилки конкурентності недетерміновані. У \`NOTES.md\` — результати і пояснення до кожного ❓.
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
### VisibilityBug

* Головний потік через 1 с ставить \`stop = true\`, а робочий крутить \`while (!stop) counter++;\`. Запустіть **без** \`volatile\`. ❓ Чи завершується програма? Поясніть через JIT (винесення читання з циклу) і відношення happens-before. Виправте \`volatile\` і, альтернативно, \`AtomicBoolean\`.
* ❓ Які ще дії створюють happens-before (старт/\`join\` потоку, вихід із \`synchronized\`, запис у \`volatile\`, \`final\`-поля після конструктора)?

### Counters

8 потоків × 10 млн інкрементів спільного лічильника:

| Варіант | Результат | Час |
| --- | --- | --- |
| \`int count++\` без синхронізації | | |
| \`volatile int count++\` | | |
| \`synchronized\` | | |
| \`AtomicLong.incrementAndGet()\` | | |
| \`LongAdder.increment()\` | | |
| \`VarHandle.getAndAdd\` над полем \`long\` | | |

❓ Чому \`volatile\` не рятує \`count++\`? Чому \`LongAdder\` швидший за \`AtomicLong\` при високій конкуренції і коли він гірший (часте читання \`sum()\`)?

### TicketIds — CAS

* Генератор номерів квитків \`LO-0001\`, \`LO-0002\`, ... з **обнуленням щодоби**: стан — \`AtomicReference<State>\` з record \`State(LocalDate day, int seq)\`; оновлення через \`compareAndSet\` у циклі (або \`updateAndGet\`). ❓ Чому тут не обійтися одним \`AtomicInteger\`?

### LockFreeStack

* Стек Трайбера \`LockFreeStack<T>\` на \`AtomicReference<Node<T>>\`: \`push\`, \`pop\` (повертає \`Optional<T>\`), без жодного замка. Перевірте: 4 потоки по 1 млн \`push\`, потім 4 потоки \`pop\` — жоден елемент не загублений і не продубльований. ❓ Що таке проблема ABA і чому в Java зі збиранням сміття вона тут не виникає?
`
    },
    {
      title: "Етап 2: Ексклюзивне блокування (3 б.)",
      content: `
### Gate і Transfers — взаємне блокування

* \`Gate\` має \`id\` і кількість пасажирів. \`Transfers.move(Gate from, Gate to, int pax)\` наївно: \`synchronized (from) { synchronized (to) { ... } }\`.
* Два потоки одночасно переводять \`A → B\` і \`B → A\` у циклі. ❓ Відтворіть взаємне блокування, знімок потоків — \`jstack <pid>\` або \`jcmd <pid> Thread.print\` — додайте в \`NOTES.md\`.
* Програмне виявлення: потік-«сторож» раз на секунду викликає \`ManagementFactory.getThreadMXBean().findDeadlockedThreads()\` і друкує учасників.
* Виправлення 1: **впорядкування замків** за \`id\`. Виправлення 2: \`ReentrantLock.tryLock(timeout)\` для обох гейтів з відкатом і випадковою паузою. ❓ Що таке livelock і як випадкова пауза його запобігає?
* Інваріант: загальна кількість пасажирів на всіх гейтах після 1 млн переведень не змінилась.

### Вибір замка й реентерабельність

* ❓ Чому не можна синхронізуватися на \`String\`-літералі, на \`Integer\` і на \`this\` у публічному класі? Перепишіть \`Gate\` на приватний \`final Object lock\`.
* Покажіть реентерабельність: \`synchronized\`-метод викликає інший \`synchronized\`-метод того ж об'єкта; для \`ReentrantLock\` надрукуйте \`getHoldCount()\`.
* Справедливий \`new ReentrantLock(true)\` проти несправедливого: ❓ порівняйте пропускну здатність і максимальний час очікування потоку.

### SpinLock і активне очікування

* \`SpinLock\` на \`AtomicBoolean\` з \`Thread.onSpinWait()\`. ❓ Порівняйте з \`ReentrantLock\` для дуже коротких (інкремент) і довгих (1 мс) критичних секцій. Коли активне очікування виправдане?

### DispatcherLock — блокування між процесами

* Диспетчерська може працювати лише в **одному** екземплярі: при старті \`FileChannel.tryLock()\` на \`airport.lock\`. Другий запуск програми друкує \`another dispatcher is running\` і завершується. ❓ Чому \`FileLock\` не захищає від потоків тієї ж JVM?
`
    },
    {
      title: "Етап 3: Неексклюзивне блокування (2 б.)",
      content: `
### Runways — Semaphore

* 3 злітно-посадкові смуги, 20 літаків-потоків. Посадка — \`tryAcquire(2, SECONDS)\`; якщо смуги немає — літак іде «на друге коло» (друкує \`holding\`) і пробує знову. Смуга звільняється у \`finally\`.
* ❓ Чим семафор з 1 дозволом відрізняється від замка (хто може викликати \`release\`)? Що станеться, якщо забути \`release\` при винятку?

### DepartureBoard — читачі й записувачі

* Табло: \`Map<String, Flight>\`; 16 потоків-читачів (пасажири дивляться табло) і 1 записувач (диспетчер змінює статуси).
* Три реалізації: \`synchronized\`, \`ReentrantReadWriteLock\`, \`StampedLock\` з **оптимістичним читанням** (\`tryOptimisticRead\` → читання → \`validate\`, інакше — \`readLock\`). ❓ Таблиця пропускної здатності читачів; чому оптимістичне читання дешевше і чому \`StampedLock\` не реентерабельний?
* ❓ Чи можна в \`ReentrantReadWriteLock\` підвищити read-замок до write-замка? А понизити write до read?
`
    },
    {
      title: "Етап 4: Сигналізація і потокобезпечні колекції (3 б.)",
      content: `
### Сигналізація

* \`BaggageBelt\` — обмежений буфер на 10 валіз на \`wait\`/\`notifyAll\` (без \`java.util.concurrent\`): 3 вантажники кладуть, 5 пасажирів забирають. ❓ Замініть \`while\` на \`if\` і \`notifyAll\` на \`notify\` — продемонструйте, що може зламатися. Потім перепишіть на \`ReentrantLock\` з двома \`Condition\` (\`notFull\`, \`notEmpty\`) і порівняйте з \`ArrayBlockingQueue\`.
* \`PreFlight\` — \`CountDownLatch(3)\`: заправка, кейтеринг і прибирання (три потоки) мають завершитися, перш ніж посадка почнеться. Тайм-аут \`await(5, SECONDS)\` → затримка рейсу.
* \`Boarding\` — \`CyclicBarrier(10, action)\`: пасажири проходять групами по 10; бар'єрна дія друкує \`group N boarded\`. ❓ Що станеться з усіма учасниками, якщо один потік буде перерваний на бар'єрі (\`BrokenBarrierException\`)?
* \`FlightPhases\` — \`Phaser\`: фази \`BOARDING → TAXI → TAKEOFF → CRUISE\`. Пасажири реєструються динамічно (\`register\`), а пасажир, що зійшов з борту до вильоту, — \`arriveAndDeregister\`. Перевизначте \`onAdvance\`, щоб друкувати назву фази й завершити фазер після \`CRUISE\`.
* \`CrewHandover\` — \`Exchanger<Logbook>\`: екіпаж, що здає зміну, і той, що приймає, обмінюються журналами.
* \`Parker\` — простий «будильник» на \`LockSupport.park()\`/\`unpark(thread)\`. ❓ Чому \`unpark\` до \`park\` не губиться, а \`notify\` до \`wait\` — губиться?

### Потокобезпечні колекції

* \`PassengerStats\`: \`ConcurrentHashMap<String, LongAdder>\` пасажирів за напрямком — \`computeIfAbsent(dest, k -> new LongAdder()).increment()\`; топ-5 напрямків через \`forEach\`/\`reduce\` з порогом паралелізму. ❓ Чому \`if (!map.containsKey(k)) map.put(k, ...)\` — помилка навіть на \`ConcurrentHashMap\`, і чим його замінити?
* ❓ \`Collections.synchronizedMap\` + ітерування без зовнішнього \`synchronized\` — продемонструйте \`ConcurrentModificationException\` і поясніть, чому ітератори \`ConcurrentHashMap\` (слабко узгоджені) його не кидають.
* \`Listeners\` — підписники табло в \`CopyOnWriteArrayList\`; ❓ коли ця колекція доречна, а коли катастрофічно повільна?
* \`Departures\` — \`DelayQueue<ScheduledDeparture>\` (\`Delayed\`): потік-диспетчер \`take()\`-ає рейси рівно в час вильоту (симульований прискорений час).
* \`LinkedTransferQueue.transfer(...)\`: передача пілоту дозволу на зліт блокується, доки пілот не **прийме** його. ❓ Чим \`transfer\` відрізняється від \`put\`?
* ❓ Чим незмінні колекції (\`List.of\`, \`Map.copyOf\`) кращі за потокобезпечні, коли дані не змінюються після публікації? Що гарантує безпечна публікація через \`final\`-поле?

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
