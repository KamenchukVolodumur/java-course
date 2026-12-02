export const lab18 = {
  id: "Lab18",
  title: "Лабораторна 18: Колекції — мережа міського транспорту",
  description: "Власні Iterable й ітератори як кінцеві автомати, ліниві генератори і композиція ітераторів, fail-fast і ListIterator; HashMap, TreeMap, LinkedHashMap і впорядковані колекції Java 21, вимоги до ключів, множини, ArrayDeque і PriorityQueue (BFS і Дейкстра), незмінні колекції й утиліти Collections; звіти на Stream API — фільтрування, проєкція, flatMap, з'єднання, сортування, групування, операції над множинами, агрегація, генерування і лінивість.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 06.1 «Ітератори», 06.2 «Колекції», 06.3 «Stream API» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Ітератори (2 б.)",
      content: `
### 1.1. Route — власна ітерабельна колекція

* \`Route implements Iterable<Stop>\` будується з \`Line\` і \`Map<String, Stop>\`; зберігає \`Stop[]\`.
* \`Route.insertAfter(String stopId, Stop newStop)\` змінює маршрут і збільшує лічильник \`modCount\`.
* Ітератор **fail-fast**: зміна маршруту під час обходу → \`ConcurrentModificationException\` при наступному \`next()\`.

### 1.2. roundTrip — кінцевий автомат

\`Iterator<Stop> roundTrip()\` зі станами \`FORWARD\`, \`BACKWARD\`, \`DONE\` проходить маршрут туди й назад, не повторюючи кінцеву зупинку:

\`\`\`text
A B C  →  A B C B A
\`\`\`

### 1.3. Iterators — генератори і лінива композиція

| Метод | Що робить |
| --- | --- |
| \`Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last)\` | генерує час відправлень на льоту, без списку |
| \`<T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p)\` | |
| \`<T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f)\` | |
| \`<T> Iterator<T> take(Iterator<T> src, int n)\` | |
| \`<T> Stream<T> stream(Iterable<T> it)\` | \`StreamSupport.stream(it.spliterator(), false)\` |

### 1.4. ListIterator

Через \`ListIterator\` вставте після кожної зупинки району \`Old Town\` технічну зупинку \`"<id>-X"\`, а потім пройдіть список **у зворотному порядку** (\`hasPrevious\`/\`previous\`).

### CollectionsTest: ітератори

Створіть власний тест \`CollectionsTest\`:

| Тест | Що перевірити |
| --- | --- |
| \`failFast()\` | \`insertAfter\` під час обходу \`Route\` → \`ConcurrentModificationException\` |
| \`roundTrip()\` | порядок \`A B C B A\` |
| \`lazyPipeline()\` | \`take(map(schedule(...), f), 3)\`, де \`f\` збільшує лічильник: після обходу лічильник рівно \`3\` |
| \`removeWhileIterating()\` | видалення зупинок району \`Center\` через \`for-each\` + \`list.remove\` → \`ConcurrentModificationException\`; через \`Iterator.remove()\` і через \`removeIf\` — працює |
`
    },
    {
      title: "Етап 2: Колекції (4 б.)",
      content: `
### 2.1. Network

| Структура | Призначення |
| --- | --- |
| \`HashMap<String, Stop> stopsById\` | пошук зупинки за id |
| \`Map<String, Set<String>> linesByStop\` | які лінії проходять через зупинку (\`computeIfAbsent\` + \`TreeSet\`) |
| \`Map<String, List<Connection>> graph\` | список суміжності: \`Connection(String to, String line, int minutes)\` |
| \`EnumMap<LineType, List<Line>>\` | лінії за типом |

### 2.2. Timetable — навігація в TreeMap

Для кожної зупинки — \`TreeMap<LocalTime, List<Departure>>\`.

| Метод | Вимоги |
| --- | --- |
| \`List<Departure> next(String stopId, LocalTime from, int n)\` | n найближчих **починаючи з** \`from\` (\`tailMap(from, true)\`); якщо до кінця доби менше — продовжити з початку доби (\`headMap\`) |
| \`Optional<Departure> lastBefore(String stopId, LocalTime t)\` | через \`floorEntry\`/\`lowerEntry\` |

### 2.3. PathFinder

| Метод | Алгоритм |
| --- | --- |
| \`List<String> fewestStops(String from, String to)\` | BFS: \`ArrayDeque\` як черга + \`HashMap<String, String> previous\` для відновлення шляху |
| \`List<String> fastest(String from, String to)\` | Дейкстра: \`PriorityQueue<Node>\`, \`record Node(String stop, int dist) implements Comparable<Node>\`; застарілі записи пропускаються |

### 2.4. RecentSearches — впорядковані колекції Java 21

Останні 5 пошуків маршрутів у \`LinkedHashMap<String, Route>\` (\`SequencedMap\`):

* повторний пошук переносить запис у кінець (\`putLast\`);
* найстаріший видаляється (\`pollFirstEntry\`);
* \`List<String> newestFirst()\` — через \`sequencedKeySet().reversed()\`.

### 2.5. Незмінність і утиліти

* \`Network.lines()\` → \`Collections.unmodifiableList(lines)\`.
* \`Network.snapshot()\` → \`List.copyOf(lines)\`.
* Використайте \`Collections.frequency\`, \`nCopies\`, \`shuffle(list, new Random(42))\`, \`max(coll, comparator)\`, \`binarySearch\`, \`disjoint\`.

### 2.6. ComplexityBench

Програма з \`main\`, яка для \`N = 100_000\` вимірює і друкує таблицю:

\`\`\`text
operation          ArrayList   LinkedList   ArrayDeque
add to end              3 ms         5 ms         2 ms
add to front         1200 ms         4 ms         2 ms
get(i) in a loop        1 ms      9000 ms            -
\`\`\`

Для \`get(i)\` у \`LinkedList\` достатньо \`N = 20_000\`.

### CollectionsTest: колекції

| Тест | Що перевірити |
| --- | --- |
| \`mutableKey()\` | клас \`MutableKey\` з \`equals\`/\`hashCode\` за полем \`name\`: після зміни \`name\` ключа в \`HashMap\` \`get\` повертає \`null\`, хоча \`keySet()\` його містить |
| \`missingHashCode()\` | те саме без \`hashCode\`: рівний за \`equals\` новий ключ не знаходиться |
| \`viewVsCopy()\` | після додавання лінії \`lines()\` бачить зміну, \`snapshot()\` — ні; обидва → \`UnsupportedOperationException\` на \`add\` |
| \`listOfNull()\` | \`List.of("a", null)\` → \`NullPointerException\` |
| \`recentSearches()\` | 6 пошуків → лишається 5; повторний пошук стає найновішим |
`
    },
    {
      title: "Етап 3: Stream API (4 б.)",
      content: `
У класі \`Reports\` — лише потоки, без циклів.

### 3.1. Групування і сортування

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`stopsPerDistrict()\` | \`TreeMap<String, Long>\` | \`groupingBy\` + \`counting\` |
| \`busiestStops(int n)\` | n зупинок з найбільшою кількістю відправлень; при рівності — за назвою | \`sorted(comparing(...).reversed().thenComparing(...))\`, \`limit\` |
| \`byType()\` | \`Map<Boolean, List<String>>\` трамвайні / інші | \`partitioningBy\` |
| \`transferStops()\` | зупинки, через які проходять ≥ 2 ліній | \`groupingBy\` + \`filter\` по entry |
| \`lineLengths()\` | \`Map<String, Integer>\` у порядку спадання довжини | \`toMap(..., ..., merge, LinkedHashMap::new)\` |

### 3.2. Проєкції і множини

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`stopNamesOfLine(String line)\` | назви зупинок лінії в порядку маршруту | «з'єднання» id → \`Stop\` через мапу |
| \`districtsOfType(LineType t)\` | \`Set<String>\` районів, через які ходить тип транспорту | \`filter\`, \`flatMap\`, \`map\`, \`toSet\` |
| \`commonStops(String a, String b)\` | спільні зупинки двох ліній | «перетин» |
| \`onlyBus()\` | зупинки, де немає трамваю | «різниця» множин |

### 3.3. Агрегація і генерація

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`headwayStats(String line, String stop)\` | \`IntSummaryStatistics\` інтервалів між відправленнями (хв) | \`IntStream.range\` по відсортованому списку |
| \`firstAfter(String stop, LocalTime t)\` | \`Optional<Departure>\` | \`filter\` + \`min\` / \`findFirst\` |
| \`earliestAndLatest()\` | \`record Span(LocalTime first, LocalTime last)\` | \`Collectors.teeing\` |
| \`totalMinutes(String line)\` | сумарний час проїзду лінією | \`reduce\` / \`mapToInt().sum()\` |
| \`timeline(LocalTime from, LocalTime to, Duration step)\` | \`List<LocalTime>\` | \`Stream.iterate(seed, hasNext, next)\` |

### CollectionsTest: потоки

| Тест | Що перевірити |
| --- | --- |
| \`streamIsLazy()\` | \`peek\` з лічильником перед \`filter\` у ланцюжку з \`findFirst\`: лічильник менший за кількість відправлень |
| \`toListIsUnmodifiable()\` | \`Stream.toList().add(...)\` → \`UnsupportedOperationException\`; до результату \`Collectors.toList()\` (на практиці \`ArrayList\`) додати можна |
| \`streamIsSingleUse()\` | повторна термінальна операція → \`IllegalStateException\` |

Закомітьте, позначте тегом \`lab18\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Під час обходу ArrayList у for-each викликається list.remove(x). Що станеться?",
      options: [
        "Елемент видалиться, обхід продовжиться коректно",
        "Ітератор помітить зміну modCount і кине ConcurrentModificationException при наступному next()",
        "Помилка компіляції",
        "Видалиться весь список"
      ],
      answer: 1,
      explanation: "Ітератори стандартних колекцій fail-fast; для видалення під час обходу використовують Iterator.remove() або removeIf."
    },
    {
      question: "Ключ HashMap змінили після вставки так, що змінився його hashCode. Що поверне map.get(key)?",
      options: [
        "Значення — HashMap перераховує хеші автоматично",
        "Найімовірніше null: запис лежить у кошику для старого хешу, а пошук іде в новому",
        "ConcurrentModificationException",
        "IllegalStateException"
      ],
      answer: 1,
      explanation: "Ключі мап мають бути незмінними (принаймні в полях, що беруть участь у equals/hashCode)."
    },
    {
      question: "Чому в Timetable для відправлень використано TreeMap<LocalTime, ...>?",
      options: [
        "TreeMap швидший за HashMap для всіх операцій",
        "Ключі впорядковані, тож ceilingKey, floorEntry, tailMap знаходять найближчі відправлення за O(log n)",
        "HashMap не підтримує LocalTime",
        "TreeMap потокобезпечний"
      ],
      answer: 1,
      explanation: "NavigableMap дає пошук «найближчого не меншого/не більшого» ключа, недоступний у HashMap."
    }
  ]
};
