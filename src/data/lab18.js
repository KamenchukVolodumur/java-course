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
### Route — власна ітерабельна колекція

* \`Route implements Iterable<Stop>\` будується з \`Line\` і \`Map<String, Stop>\`; зберігає \`Stop[]\`.
* Ітератор **fail-fast**: у \`Route\` є лічильник модифікацій \`modCount\`, а метод \`Route.insertAfter(String stopId, Stop newStop)\` його збільшує. Зміна маршруту під час обходу → \`ConcurrentModificationException\` при наступному \`next()\`.
* \`Iterator<Stop> roundTrip()\` — **кінцевий автомат** зі станами \`FORWARD\`, \`BACKWARD\`, \`DONE\`: проходить маршрут туди й назад, не повторюючи кінцеву зупинку (\`A B C B A\`).

### Iterators — генератори і лінива композиція

* \`Iterator<LocalTime> schedule(LocalTime first, Duration headway, LocalTime last)\` — генерує час відправлень на льоту, не створюючи списку.
* \`<T> Iterator<T> filter(Iterator<T> src, Predicate<? super T> p)\`, \`<T, R> Iterator<R> map(Iterator<T> src, Function<? super T, ? extends R> f)\`, \`<T> Iterator<T> take(Iterator<T> src, int n)\`.
* ❓ Покажіть лінивість: обгорніть \`schedule\` у \`map\` з виводом у консоль і викличте \`take(..., 3)\`. Скільки разів спрацювала функція \`map\`? Порівняйте з підходом «спершу зібрати список».
* \`<T> Stream<T> stream(Iterable<T> it)\` через \`StreamSupport.stream(it.spliterator(), false)\`.

### Fail-fast і ListIterator

* ❓ Видаліть з \`ArrayList<Stop>\` усі зупинки району \`Center\` через \`for-each\` + \`list.remove\` — що станеться? Перепишіть через \`Iterator.remove()\` і через \`removeIf\`.
* Через \`ListIterator\` вставте після кожної зупинки району \`Old Town\` технічну зупинку \`"<id>-X"\` і пройдіть список **у зворотному порядку** (\`hasPrevious\`/\`previous\`).
`
    },
    {
      title: "Етап 2: Колекції (4 б.)",
      content: `
### Network

| Структура | Призначення |
| --- | --- |
| \`HashMap<String, Stop> stopsById\` | пошук зупинки за id |
| \`Map<String, Set<String>> linesByStop\` | які лінії проходять через зупинку (\`computeIfAbsent\` + \`TreeSet\`) |
| \`Map<String, List<Connection>> graph\` | список суміжності: \`Connection(String to, String line, int minutes)\` |
| \`EnumMap<LineType, List<Line>>\` | лінії за типом |

### Timetable — навігація в TreeMap

* Для кожної зупинки — \`TreeMap<LocalTime, List<Departure>>\`.
* \`List<Departure> next(String stopId, LocalTime from, int n)\` — n найближчих відправлень **починаючи з** \`from\` (\`tailMap(from, true)\`); якщо до кінця доби їх менше — продовжити з початку доби (\`headMap\`).
* \`Optional<Departure> lastBefore(String stopId, LocalTime t)\` — через \`floorEntry\`/\`lowerEntry\`.
* ❓ Чому тут \`TreeMap\`, а не \`HashMap\`? Яка складність \`ceilingKey\`?

### PathFinder

* \`List<String> fewestStops(String from, String to)\` — BFS з \`ArrayDeque\` як черги і \`HashMap<String, String> previous\` для відновлення шляху.
* \`List<String> fastest(String from, String to)\` — алгоритм Дейкстри з \`PriorityQueue<Node>\`, де \`record Node(String stop, int dist) implements Comparable<Node>\`. Застарілі записи в черзі пропускаються.
* ❓ Чому \`ArrayDeque\` кращий за \`Stack\` і \`LinkedList\` як стек і черга?

### RecentSearches — впорядковані колекції Java 21

* Зберігає останні 5 пошуків маршрутів у \`LinkedHashMap<String, Route>\` (\`SequencedMap\`): повторний пошук переносить запис у кінець (\`putLast\`), найстаріший видаляється (\`pollFirstEntry\`). Метод \`List<String> newestFirst()\` — через \`sequencedKeySet().reversed()\`.

### Вимоги до ключів

* ❓ Створіть клас \`MutableKey\` з полем \`name\`, \`equals\` і \`hashCode\` за ним. Покладіть його в \`HashMap\`, змініть \`name\` і спробуйте знайти. Що станеться? Потім видаліть \`hashCode\` (залиште лише \`equals\`) — що зміниться? Поясніть, як \`HashMap\` знаходить кошик і чому з Java 8 довгі кошики перетворюються на дерева.

### Незмінність і утиліти

* \`Network.lines()\` повертає \`Collections.unmodifiableList(lines)\`, а \`Network.snapshot()\` — \`List.copyOf(lines)\`. ❓ Покажіть, що після додавання лінії в мережу перше «бачить» зміну, а друге — ні. Що буде при \`List.of("a", null)\`?
* Використайте \`Collections.frequency\`, \`Collections.nCopies\`, \`Collections.shuffle(list, new Random(42))\`, \`Collections.max(coll, comparator)\`, \`Collections.binarySearch\`, \`Collections.disjoint\`.
* ❓ Заповніть таблицю складності (\`get(i)\`, \`add\` у кінець, \`add(0, x)\`, \`contains\`, \`remove(Object)\`) для \`ArrayList\`, \`LinkedList\`, \`HashSet\`, \`TreeSet\`, \`ArrayDeque\`, \`PriorityQueue\`.
`
    },
    {
      title: "Етап 3: Stream API (4 б.)",
      content: `
У класі \`Reports\` (лише потоки, без циклів):

| Метод | Що повертає | Ключові операції |
| --- | --- | --- |
| \`stopsPerDistrict()\` | \`TreeMap<String, Long>\` | \`groupingBy\` + \`counting\` |
| \`busiestStops(int n)\` | n зупинок з найбільшою кількістю відправлень, при рівності — за назвою | \`sorted(comparing(...).reversed().thenComparing(...))\`, \`limit\` |
| \`stopNamesOfLine(String line)\` | назви зупинок лінії в порядку маршруту | «з'єднання» id → \`Stop\` через мапу |
| \`districtsOfType(LineType t)\` | \`Set<String>\` районів, через які ходить тип транспорту | \`filter\`, \`flatMap\`, \`map\`, \`toSet\` |
| \`byType()\` | \`Map<Boolean, List<String>>\` трамвайні / інші | \`partitioningBy\` |
| \`transferStops()\` | зупинки, через які проходять ≥ 2 ліній | \`groupingBy\` + \`filter\` по entry |
| \`commonStops(String a, String b)\` | спільні зупинки двох ліній | операція «перетин» |
| \`onlyBus()\` | зупинки, де немає трамваю | «різниця» множин |
| \`headwayStats(String line, String stop)\` | \`IntSummaryStatistics\` інтервалів між відправленнями (хв) | \`IntStream.range\` по відсортованому списку |
| \`firstAfter(String stop, LocalTime t)\` | \`Optional<Departure>\` | \`filter\` + \`min\` / \`findFirst\` |
| \`lineLengths()\` | \`Map<String, Integer>\` у порядку спадання довжини | \`toMap(..., ..., merge, LinkedHashMap::new)\` |
| \`earliestAndLatest()\` | \`record Span(LocalTime first, LocalTime last)\` | \`Collectors.teeing\` |
| \`totalMinutes(String line)\` | сумарний час проїзду лінією | \`reduce\` / \`mapToInt().sum()\` |
| \`timeline(LocalTime from, LocalTime to, Duration step)\` | \`List<LocalTime>\` | \`Stream.iterate(seed, hasNext, next)\` |

❓ Лінивість і добрі практики:

* Додайте \`peek(s -> counter.incrementAndGet())\` перед \`filter\` у \`firstAfter\` і поясніть, чому лічильник менший за кількість відправлень.
* Чому \`forEach(list::add)\` на зовнішньому списку — поганий стиль, а \`toList()\` — добрий? Чим \`Stream.toList()\` відрізняється від \`Collectors.toList()\`?
* Що станеться, якщо використати потік двічі? Чому \`parallel()\` тут не дасть виграшу?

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
