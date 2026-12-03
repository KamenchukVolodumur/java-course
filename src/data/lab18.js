export const lab18 = {
  id: "Lab18",
  title: "Лабораторна 18: Колекції — мережа міського транспорту",
  description: "Власні Iterable й ітератори як кінцеві автомати, ліниві генератори і композиція ітераторів, fail-fast і ListIterator; HashMap, TreeMap, LinkedHashMap і впорядковані колекції Java 21, вимоги до ключів, множини, ArrayDeque і PriorityQueue (BFS і Дейкстра), незмінні колекції й утиліти Collections; звіти на Stream API — фільтрування, проєкція, flatMap, з'єднання, сортування, групування, операції над множинами, агрегація, генерування і лінивість.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви напишете модель транспортної мережі міста: зупинки, лінії трамваїв і автобусів, розклад відправлень. На ній ви потренуєтеся в усьому, що дає Java Collections Framework: від власного ітератора до пошуку найкоротшого маршруту і звітів на Stream API.

\`\`\`text
src/main/java/pl/mini/transit/
├── TransitDemo.java
├── model/      Stop, Line, LineType, Departure, Connection
├── iter/       Route, Iterators
├── network/    Network, PathFinder, Timetable, RecentSearches
├── report/     Reports
└── data/       DataLoader  (читає stops.csv, lines.csv, departures.csv з resources)
\`\`\`

### Дані

Створіть невеликі CSV-файли самостійно (щонайменше 15 зупинок у 4 районах, 5 ліній, з яких 2 трамвайні, і по 10+ відправлень на лінію):

\`\`\`text
stops.csv:      id;name;district          S01;Центральний вокзал;Center
lines.csv:      number;type;stops         T1;TRAM;S01,S02,S05,S07
departures.csv: line;stop;time            T1;S01;06:15
\`\`\`

\`model\` — records: \`Stop(String id, String name, String district)\`, \`Line(String number, LineType type, List<String> stopIds)\`, \`Departure(String line, String stopId, LocalTime time)\`.

> [!CAUTION]
> У \`iter\` заборонено використовувати колекції для зберігання «майбутніх» елементів: ітератори мають бути **лінивими**. У \`report\` — лише Stream API, без циклів \`for\`.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
public Iterator<T> iterator() {
    return new Iterator<>() {
        int i = 0;                                  // стан автомата
        public boolean hasNext() { return i < items.length; }
        public T next() {
            if (!hasNext()) throw new NoSuchElementException();
            return items[i++];
        }
    };
}
\`\`\`

\`\`\`java
map.computeIfAbsent(key, k -> new ArrayList<>()).add(value);   // мультимапа
map.merge(word, 1, Integer::sum);                               // лічильник
NavigableMap<LocalTime, X> t = new TreeMap<>();  t.ceilingKey(now);  t.tailMap(now, true);
\`\`\`

\`\`\`java
Map<String, Long> byDistrict = stops.stream()
    .collect(Collectors.groupingBy(Stop::district, TreeMap::new, Collectors.counting()));
\`\`\`
`
    },
    {
      title: "Етап 1: Ітератори",
      content: `
### 1.1. Route — власна ітерабельна колекція

* \`Route implements Iterable<Stop>\` — зупинки однієї лінії в порядку руху. Будується з \`Line\` (у ній id зупинок) і \`Map<String, Stop>\` (id → зупинка); зберігає \`Stop[]\`. \`for (Stop s : route)\` обходить зупинки від першої до кінцевої.
* \`Route.insertAfter(String stopId, Stop newStop)\` вставляє \`newStop\` одразу після зупинки з id \`stopId\` і збільшує лічильник \`modCount\`.
* Ітератор **fail-fast**: зміна маршруту під час обходу → \`ConcurrentModificationException\` при наступному \`next()\`.

**Матеріал:** [Ітератори → Власна ітерабельна колекція](#06-iterators/sec-6) · [Ітератори → Iterable](#06-iterators/sec-1)

### 1.2. roundTrip — кінцевий автомат

\`Iterator<Stop> roundTrip()\` зі станами \`FORWARD\`, \`BACKWARD\`, \`DONE\` проходить маршрут туди й назад, не повторюючи кінцеву зупинку:

\`\`\`text
A B C  →  A B C B A
\`\`\`

**Матеріал:** [Ітератори → Ітератор як кінцевий автомат](#06-iterators/sec-3)

### 1.3. Iterators — генератори і лінива композиція

Усі методи **ліниві**: наступний елемент обчислюється лише під час \`next()\`, проміжних списків немає.

| Метод | Що робить |
| --- | --- |
| \`Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last)\` | видає час відправлень \`first\`, \`first + headway\`, … поки не пізніше за \`last\`: \`(06:00, 20 хв, 07:00)\` → \`06:00 06:20 06:40 07:00\` |
| \`<T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p)\` | видає лише ті елементи \`src\`, для яких \`p\` істинний |
| \`<T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f)\` | видає \`f(x)\` для кожного елемента \`x\` з \`src\` |
| \`<T> Iterator<T> take(Iterator<T> src, int n)\` | видає перші \`n\` елементів \`src\` (або менше, якщо \`src\` коротший) і далі \`src\` не читає |
| \`<T> Stream<T> stream(Iterable<T> it)\` | повертає потік з елементів \`it\`: \`StreamSupport.stream(it.spliterator(), false)\` |

**Матеріал:** [Ітератори → Генератори без yield](#06-iterators/sec-4) · [Ітератори → Лінива композиція ітераторів](#06-iterators/sec-5)

### 1.4. ListIterator

Через \`ListIterator\` вставте після кожної зупинки району \`Old Town\` технічну зупинку \`"<id>-X"\`, а потім пройдіть список **у зворотному порядку** (\`hasPrevious\`/\`previous\`).

**Матеріал:** [Ітератори → ListIterator](#06-iterators/sec-8)

### CollectionsTest: ітератори

Створіть власний тест \`CollectionsTest\`:

| Тест | Що перевірити |
| --- | --- |
| \`failFast()\` | \`insertAfter\` під час обходу \`Route\` → \`ConcurrentModificationException\` |
| \`roundTrip()\` | порядок \`A B C B A\` |
| \`lazyPipeline()\` | \`take(map(schedule(...), f), 3)\`, де \`f\` збільшує лічильник: після обходу лічильник рівно \`3\` |
| \`removeWhileIterating()\` | видалення зупинок району \`Center\` через \`for-each\` + \`list.remove\` → \`ConcurrentModificationException\`; через \`Iterator.remove()\` і через \`removeIf\` — працює |

**Матеріал:** [Ітератори → Fail-fast ітератори](#06-iterators/sec-7)
`
    },
    {
      title: "Етап 2: Колекції",
      content: `
### 2.1. Network

\`Network\` — транспортна мережа: зупинки, лінії та зв'язки між сусідніми зупинками. Під кожен запит — своя структура:

| Структура | Призначення | Метод |
| --- | --- | --- |
| \`HashMap<String, Stop> stopsById\` | пошук зупинки за id | \`Optional<Stop> stop(String id)\` |
| \`Map<String, Set<String>> linesByStop\` | які лінії проходять через зупинку (\`computeIfAbsent\` + \`TreeSet\`) | \`Set<String> linesAt(String stopId)\` — номери ліній, відсортовані |
| \`Map<String, List<Connection>> graph\` | список суміжності: \`Connection(String to, String line, int minutes)\` — до сусідньої зупинки \`to\` лінією \`line\` за \`minutes\` хв | \`List<Connection> connections(String stopId)\` |
| \`EnumMap<LineType, List<Line>>\` | лінії за типом | \`List<Line> linesOfType(LineType type)\` |

\`void addLine(Line line)\` додає лінію й оновлює **всі** чотири структури.

**Матеріал:** [Колекції → Типові ідіоми з Map](#06-collections/sec-3-h0) · [Колекції → Вимоги до ключів](#06-collections/sec-3-h1) · [Колекції → Множини: Set](#06-collections/sec-4)

### 2.2. Timetable — навігація в TreeMap

Для кожної зупинки — \`TreeMap<LocalTime, List<Departure>>\`.

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`List<Departure> next(String stopId, LocalTime from, int n)\` | повертає \`n\` найближчих відправлень із зупинки, **починаючи з** \`from\` включно; якщо до кінця доби їх менше — продовжує з початку доби (розклад щоденний) | \`tailMap(from, true)\`, потім \`headMap\` |
| \`Optional<Departure> lastBefore(String stopId, LocalTime t)\` | повертає останнє відправлення **строго до** \`t\` або \`Optional.empty()\` | \`lowerEntry\` (порівняйте з \`floorEntry\`) |

**Матеріал:** [Колекції → TreeMap і LinkedHashMap](#06-collections/sec-3-h3)

### 2.3. PathFinder

Обидва методи повертають шлях — id зупинок від \`from\` до \`to\` включно; якщо \`to\` недосяжна — порожній список.

| Метод | Що робить | Алгоритм |
| --- | --- | --- |
| \`List<String> fewestStops(String from, String to)\` | шлях з найменшою кількістю перегонів | BFS: \`ArrayDeque\` як черга + \`HashMap<String, String> previous\` для відновлення шляху |
| \`List<String> fastest(String from, String to)\` | шлях з найменшим сумарним часом (\`Connection.minutes\`) | Дейкстра: \`PriorityQueue<Node>\`, \`record Node(String stop, int dist) implements Comparable<Node>\`; застарілі записи пропускаються |

**Матеріал:** [Колекції → Інші колекції: черги, стеки, купи](#06-collections/sec-5)

### 2.4. RecentSearches — впорядковані колекції Java 21

Пам'ятає останні 5 пошуків маршрутів (запит → знайдений \`Route\`) у \`LinkedHashMap<String, Route>\` (\`SequencedMap\`):

* повторний пошук переносить запис у кінець (\`putLast\`);
* найстаріший видаляється (\`pollFirstEntry\`);
* \`List<String> newestFirst()\` повертає запити від найновішого до найстарішого — через \`sequencedKeySet().reversed()\`.

**Матеріал:** [Колекції → Впорядковані колекції (Java 21)](#06-collections/sec-3-h4)

### 2.5. Незмінність і утиліти

* \`Network.lines()\` повертає «живе» представлення ліній лише для читання: бачить лінії, додані пізніше — \`Collections.unmodifiableList(lines)\`.
* \`Network.snapshot()\` повертає незмінну копію ліній на цей момент — \`List.copyOf(lines)\`.
* Використайте \`Collections.frequency\`, \`nCopies\`, \`shuffle(list, new Random(42))\`, \`max(coll, comparator)\`, \`binarySearch\`, \`disjoint\`.

**Матеріал:** [Колекції → Представлення лише для читання й незмінні колекції](#06-collections/sec-6) · [Колекції → Фабричні методи колекцій](#06-collections/sec-7) · [Колекції → Утилітний клас Collections](#06-collections/sec-8)

### 2.6. ComplexityBench

Програма з \`main\`, яка для \`N = 100_000\` вимірює і друкує таблицю:

\`\`\`text
operation          ArrayList   LinkedList   ArrayDeque
add to end              3 ms         5 ms         2 ms
add to front         1200 ms         4 ms         2 ms
get(i) in a loop        1 ms      9000 ms            -
\`\`\`

Для \`get(i)\` у \`LinkedList\` достатньо \`N = 20_000\`.

**Матеріал:** [Колекції → Складність операцій](#06-collections/sec-5-h0) · [Колекції → Як працює HashMap](#06-collections/sec-3-h2)

### CollectionsTest: колекції

| Тест | Що перевірити |
| --- | --- |
| \`mutableKey()\` | клас \`MutableKey\` з \`equals\`/\`hashCode\` за полем \`name\`: після зміни \`name\` ключа в \`HashMap\` \`get\` повертає \`null\`, хоча \`keySet()\` його містить |
| \`missingHashCode()\` | те саме без \`hashCode\`: рівний за \`equals\` новий ключ не знаходиться |
| \`viewVsCopy()\` | після додавання лінії \`lines()\` бачить зміну, \`snapshot()\` — ні; обидва → \`UnsupportedOperationException\` на \`add\` |
| \`listOfNull()\` | \`List.of("a", null)\` → \`NullPointerException\` |
| \`recentSearches()\` | 6 пошуків → лишається 5; повторний пошук стає найновішим |

**Матеріал:** [Колекції → Вимоги до ключів](#06-collections/sec-3-h1) · [Колекції → Представлення лише для читання й незмінні колекції](#06-collections/sec-6)
`
    },
    {
      title: "Етап 3: Stream API",
      content: `
У класі \`Reports\` — лише потоки, без циклів.

### 3.1. Групування і сортування

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`stopsPerDistrict()\` | кількість зупинок у кожному районі, райони за абеткою: \`TreeMap<String, Long>\` | \`groupingBy\` + \`counting\` |
| \`busiestStops(int n)\` | \`n\` зупинок з найбільшою кількістю відправлень; при рівності — за назвою | \`sorted(comparing(...).reversed().thenComparing(...))\`, \`limit\` |
| \`byType()\` | номери ліній, розділені на трамвайні (\`true\`) та інші (\`false\`): \`Map<Boolean, List<String>>\` | \`partitioningBy\` |
| \`transferStops()\` | id зупинок, через які проходять ≥ 2 ліній (пересадкові) | \`groupingBy\` + \`filter\` по entry |
| \`lineLengths()\` | номер лінії → кількість її зупинок, за спаданням кількості (при рівності — за номером): \`LinkedHashMap<String, Integer>\` | \`toMap(..., ..., merge, LinkedHashMap::new)\` |

**Матеріал:** [Stream API → Групування](#06-streams/sec-3-h4) · [Stream API → Сортування](#06-streams/sec-3-h3)

### 3.2. Проєкції і множини

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`stopNamesOfLine(String line)\` | назви зупинок лінії в порядку маршруту | «з'єднання» id → \`Stop\` через мапу |
| \`districtsOfType(LineType t)\` | \`Set<String>\` районів, через які ходить тип транспорту | \`filter\`, \`flatMap\`, \`map\`, \`toSet\` |
| \`commonStops(String a, String b)\` | id зупинок, через які проходять обидві лінії \`a\` і \`b\` | «перетин» |
| \`onlyBus()\` | id зупинок, через які проходить якась лінія, але жоден трамвай | «різниця» множин |

**Матеріал:** [Stream API → Проєкція](#06-streams/sec-3-h1) · [Stream API → З'єднання](#06-streams/sec-3-h2) · [Stream API → Операції над множинами](#06-streams/sec-3-h5)

### 3.3. Агрегація і генерація

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`headwayStats(String line, String stop)\` | статистика (мін., макс., середнє, кількість) інтервалів у хвилинах між сусідніми відправленнями лінії із зупинки: \`IntSummaryStatistics\` | \`IntStream.range\` по відсортованому списку |
| \`firstAfter(String stop, LocalTime t)\` | перше відправлення із зупинки о \`t\` або пізніше: \`Optional<Departure>\` | \`filter\` + \`min\` / \`findFirst\` |
| \`earliestAndLatest()\` | найраніше і найпізніше відправлення в усьому розкладі: \`record Span(LocalTime first, LocalTime last)\` | \`Collectors.teeing\` |
| \`totalMinutes(String line)\` | час проїзду лінією від першої до кінцевої: кількість перегонів × \`LineType.minutesPerHop()\` | \`reduce\` / \`mapToInt().sum()\` |
| \`timeline(LocalTime from, LocalTime to, Duration step)\` | моменти \`from\`, \`from + step\`, … поки не пізніше за \`to\`: \`List<LocalTime>\` | \`Stream.iterate(seed, hasNext, next)\` |

**Матеріал:** [Stream API → Агрегація](#06-streams/sec-3-h8) · [Stream API → Генерування](#06-streams/sec-3-h9)

### CollectionsTest: потоки

| Тест | Що перевірити |
| --- | --- |
| \`streamIsLazy()\` | \`peek\` з лічильником перед \`filter\` у ланцюжку з \`findFirst\`: лічильник менший за кількість відправлень |
| \`toListIsUnmodifiable()\` | \`Stream.toList().add(...)\` → \`UnsupportedOperationException\`; до результату \`Collectors.toList()\` (на практиці \`ArrayList\`) додати можна |
| \`streamIsSingleUse()\` | повторна термінальна операція → \`IllegalStateException\` |

Закомітьте, позначте тегом \`lab18\` і запуште.

**Матеріал:** [Stream API → Ліниве виконання](#06-streams/sec-2) · [Stream API → Добрі практики](#06-streams/sec-4)
`
    }
  ]
};
