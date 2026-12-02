export const lab16 = {
  id: "Lab16",
  title: "Лабораторна 16: Створення типів — система бронювання готелю",
  description: "Класи, порядок ініціалізації, Builder і незмінні типи; об'єкти-значення на records; sealed-ієрархія номерів з абстрактним класом, правилами перевизначення й приховуванням членів; protected між пакетами; інтерфейси з default-, static- і private-методами та конфліктами; enum з полями й поведінкою констант, EnumSet і EnumMap; статичні, внутрішні, локальні й анонімні класи; generics з обмеженнями, рекурсивними обмеженнями, wildcards (PECS), стиранням типів і сирими типами.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 04.1 «Класи», 04.2 «Наслідування», 04.3 «Об'єкти-значення», 04.4 «Модифікатори доступу», 04.5 «Інтерфейси», 04.6 «Перелічення», 04.7 «Вкладені типи», 04.8 «Generics» · **Час:** 3 год · **Бали:** 10

Ви змоделюєте ядро системи бронювання готелю. Тут немає складних алгоритмів: оцінюється **дизайн типів** — які члени \`private\`, а які \`protected\`, де record, а де клас, де інтерфейс, а де абстрактний клас, і чи коректно оголошено generics.

\`\`\`text
src/main/java/pl/mini/hotel/
├── HotelDemo.java
├── model/        Money, Guest, DateRange, Stay
├── rooms/        Room, SingleRoom, DoubleRoom, Suite
│   └── family/   FamilyRoom   (інший пакет — для перевірки protected)
├── pricing/      Season, Amenity, Billable, Discountable, PricingRule, Refundable
├── booking/      Hotel (з вкладеними типами), Booking
└── util/         Interval, Repository, Identifiable, Entity
src/test/java/pl/mini/hotel/
├── HotelTest.java            ← надано
└── DesignTest.java           ← ваш
\`\`\`

### Правила

* Усі поля — \`private\` (або \`protected\`, якщо це обґрунтовано в коментарі).
* Сеттерів немає взагалі: об'єкти або незмінні, або змінюються лише через методи предметної області (\`checkIn\`, \`cancel\`, ...).
* \`HotelDemo\` демонструє кожну вимогу.
* Поведінку, яку легко зламати (рівність, приховування, пастка конструктора, стирання типів), фіксуйте тестами в \`DesignTest\`.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
public record Money(long cents, String currency) {
    public Money {                                     // компактний конструктор: валідація
        if (cents < 0) throw new IllegalArgumentException("negative: " + cents);
        Objects.requireNonNull(currency);
    }
    public Money plus(Money o) { requireSame(o); return new Money(cents + o.cents, currency); }
}
\`\`\`

\`\`\`java
public sealed abstract class Room permits SingleRoom, DoubleRoom, Suite { ... }
public non-sealed class DoubleRoom extends Room { ... }       // від неї можна наслідуватися далі
public final class Suite extends Room { ... }
\`\`\`

\`\`\`java
// LocalDate implements Comparable<ChronoLocalDate>, а не Comparable<LocalDate>!
record Interval<T extends Comparable<? super T>>(T from, T to) { ... }
static <T> void copy(List<? super T> dst, List<? extends T> src) { ... }   // PECS
\`\`\`
`
    },
    {
      title: "Етап 1: Класи й об'єкти-значення (2 б.)",
      content: `
### Money — record

| Член | Вимоги |
| --- | --- |
| компактний конструктор | \`cents < 0\` або \`currency == null\` → виняток |
| \`static Money of(String amount, String currency)\` | через \`BigDecimal\`, без \`double\`: \`Money.of("12.50", "PLN")\` |
| \`plus\`, \`minus\` | різні валюти → \`IllegalArgumentException\`; результат \`minus\` < 0 → виняток |
| \`times(double factor)\` | округлення \`HALF_EVEN\` |
| \`toString()\` | \`12.50 PLN\` |

### DateRange — record

* \`DateRange(LocalDate from, LocalDate to)\`, вимога \`from < to\`;
* \`long nights()\`;
* \`boolean overlaps(DateRange other)\`.

### Guest — клас з Builder

| Поля | |
| --- | --- |
| обов'язкові | \`firstName\`, \`lastName\`, \`email\` |
| необов'язкові | \`phone\`, \`nationality\`, \`vip\`, \`notes\` (список рядків) |

* Приватний конструктор + статичний вкладений \`Guest.Builder\` з fluent-методами.
* \`build()\` перевіряє обов'язкові поля: \`IllegalStateException("missing: email")\`.
* Клас незмінний: \`final\` поля, \`List.copyOf(notes)\`, гетери без сеттерів.
* Кожен гість отримує унікальний \`id\` зі **статичного** лічильника.

### Порядок ініціалізації

Створіть окремий клас \`InitOrder\` (не \`Guest\`) зі статичним блоком, ініціалізатором поля, блоком екземпляра і конструктором. Кожен додає свою мітку до \`static List<String> LOG\`: \`static block\`, \`field init\`, \`instance block\`, \`constructor\`.

### DesignTest: значення

| Тест | Що перевірити |
| --- | --- |
| \`moneyIsAValue()\` | \`Money.of("10.00", "PLN")\` і \`Money.of("10", "PLN")\` — \`assertEquals\` і \`assertNotSame\`; однаковий \`hashCode\` |
| \`moneyAsMapKey()\` | \`HashMap<Money, String>\`: \`put\` з одним екземпляром, \`get\` з іншим, рівним йому |
| \`guestIsImmutable()\` | зміна списку, переданого в \`notes(...)\`, не впливає на гостя; \`g.notes().add(...)\` → \`UnsupportedOperationException\` |
| \`initOrder()\` | після двох \`new InitOrder()\` \`LOG\` дорівнює \`[static block, field init, instance block, constructor, field init, instance block, constructor]\` |
`
    },
    {
      title: "Етап 2: Наслідування й sealed-ієрархія (3 б.)",
      content: `
\`\`\`text
Room (sealed, abstract)
├── SingleRoom (final)
├── DoubleRoom (non-sealed) ── FamilyRoom   (пакет rooms.family)
└── Suite (final)
\`\`\`

### 2.1. Room

* Поля \`private final String number\`, \`private final int capacity\`.
* Конструктор \`protected Room(String number, int capacity)\` з валідацією.
* \`protected abstract Money baseNightlyPrice()\`.
* **Шаблонний метод** \`public final Money priceFor(DateRange range, Season season)\` = базова ціна × ночі × коефіцієнт сезону.

### 2.2. protected між пакетами

* \`protected String describeExtras()\` у \`Room\` повертає \`""\`; підкласи перевизначають.
* \`FamilyRoom\` у пакеті \`rooms.family\` — дозволено, бо \`DoubleRoom\` є \`non-sealed\`.
* У \`FamilyRoom.describeExtras()\` викличте \`super.describeExtras()\` і додайте \`"cots: 2"\`.

### 2.3. Коваріантний тип повернення

\`Room copyWithNumber(String number)\` у \`Room\`; \`Suite\` перевизначає його з типом повернення \`Suite\`. Перевірка: \`Suite s2 = suite.copyWithNumber("502");\` компілюється без приведення.

### 2.4. Приховування

* \`public static String kind()\` — у \`Room\` (\`"room"\`) і в \`Suite\` (\`"suite"\`).
* Поле \`protected String label\` — в обох класах.
* \`toString()\` — перевизначений у \`Suite\`.

### 2.5. Пастка конструктора

1. Нехай конструктор \`Room\` записує \`describeExtras()\` у поле \`extrasAtCreation\`, а \`FamilyRoom.describeExtras()\` використовує власне поле \`cots\`.
2. Напишіть тест, який показує, що \`extrasAtCreation\` містить \`cots: 0\`, а не \`cots: 2\`.
3. Виправте: конструктор \`Room\` не викликає перевизначуваних методів, а \`extrasAtCreation\` стає методом.
4. Оновіть тест під правильну поведінку.

### 2.6. summary(Room)

\`String summary(Room r)\` у \`HotelDemo\` — двома способами:

* \`instanceof\` зі зразком: \`if (r instanceof Suite s && s.hasButler())\`;
* \`switch\` з вичерпністю **без** \`default\` (завдяки \`sealed\`).

### DesignTest: наслідування

| Тест | Що перевірити |
| --- | --- |
| \`hiding()\` | для \`Room r = new Suite(...)\`: \`Room.kind()\` і \`r.label\` — версія \`Room\`; \`r.toString()\` — версія \`Suite\` |
| \`constructorTrap()\` | з пункту 2.5 |
| \`summaryIsExhaustive()\` | \`summary\` для кожного з чотирьох типів номерів |
`
    },
    {
      title: "Етап 3: Інтерфейси й перелічення (2 б.)",
      content: `
### 3.1. Season

\`enum Season { LOW(0.8), MID(1.0), HIGH(1.35); }\` — поле \`multiplier\`, конструктор і \`static Season of(LocalDate date)\`:

| Період | Сезон |
| --- | --- |
| червень–серпень, 20.12–10.01 | \`HIGH\` |
| листопад, березень | \`LOW\` |
| решта | \`MID\` |

### 3.2. Amenity

\`enum Amenity { WIFI, PARKING, BREAKFAST, SPA }\` з абстрактним \`Money dailyCost()\`. Кожна константа реалізує його **у своєму тілі** (WIFI — 0, BREAKFAST — 45 PLN тощо).

Номер має \`EnumSet<Amenity> amenities\`. Додайте до \`Room\`:

| Метод | Через |
| --- | --- |
| \`EnumSet<Amenity> missingAmenities()\` | \`EnumSet.complementOf\` |
| \`static EnumSet<Amenity> paidAmenities()\` | \`EnumSet.range(PARKING, SPA)\` |
| порожній набір для номера без зручностей | \`EnumSet.noneOf\` |

### 3.3. Заповненість

\`Hotel\` рахує заповненість \`EnumMap<Season, Integer>\`: \`Map<Season, Integer> occupancy()\`.

### 3.4. Інтерфейси Billable і Discountable

\`\`\`java
interface Billable {
    Money total();
    default String describe() { return "total " + total(); }
    static Billable of(Money m) { ... }
    private ... // допоміжний метод форматування
}
interface Discountable {
    int discountPercent();
    default String describe() { ... }
}
\`\`\`

\`Booking implements Billable, Discountable\` — конфлікт двох \`describe()\`. Розв'яжіть, поєднавши обидва через \`Billable.super.describe()\` і \`Discountable.super.describe()\`.

### 3.5. PricingRule

\`\`\`java
@FunctionalInterface
interface PricingRule {
    Money apply(Money price, Booking b);
    default PricingRule andThen(PricingRule next) { ... }
}
\`\`\`

Правила «−10% для VIP» і «−15% за 7+ ночей» компонуються в ланцюжок.

### 3.6. Refundable

Маркерний інтерфейс \`Refundable\`. \`Booking.cancel()\` повертає повну суму лише для бронювань, що його реалізують; для решти — 50%.

### DesignTest: перелічення

| Тест | Що перевірити |
| --- | --- |
| \`enumBasics()\` | \`Amenity.valueOf("SPA")\`, \`values().length\`, \`SPA.name()\`, \`SPA.ordinal()\`; \`valueOf("spa")\` → \`IllegalArgumentException\` |
| \`enumSets()\` | \`missingAmenities()\` і \`paidAmenities()\` для конкретного номера |
| \`describeConflict()\` | \`booking.describe()\` містить обидві частини |
| \`refund()\` | повна і часткова сума скасування |
`
    },
    {
      title: "Етап 4: Вкладені типи й generics (3 б.)",
      content: `
### 4.1. Hotel — чотири види вкладених класів

| Вид | Клас | Вимоги |
| --- | --- | --- |
| статичний вкладений | \`Hotel.Floor(int number, List<Room> rooms)\` | record, не потребує екземпляра \`Hotel\` |
| внутрішній | \`Hotel.Reservation\` | \`toString\` використовує \`Hotel.this.name\`; створюється в \`Hotel.book(...)\` |
| локальний | \`class Candidate implements Comparable<Candidate>\` у \`findAvailable(DateRange range, int guests)\` | сортування за ціною; захоплює effectively final \`range\` |
| анонімний | \`Comparator<Room>\` за номером кімнати | потім замініть на \`Comparator.comparing\` |

У \`HotelDemo\` створіть \`Reservation\` ззовні через \`hotel.new Reservation(...)\`.

### 4.2. Repository

\`\`\`java
interface Identifiable<ID extends Comparable<ID>> { ID id(); }

class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>> {
    void save(T item);
    Optional<T> findById(ID id);
    List<T> findAll(Predicate<? super T> filter);
    List<T> sorted();                       // за id
}
\`\`\`

Використайте для гостей (\`Long\`) і номерів (\`String\`).

### 4.3. Interval і узагальнені методи

| Оголошення | Вимоги |
| --- | --- |
| \`record Interval<T extends Comparable<? super T>>(T from, T to)\` | \`contains(T)\`, \`overlaps(Interval<T>)\`; має працювати з \`LocalDate\` |
| \`static <T extends Comparable<? super T>> T max(Collection<? extends T> items)\` | порожня колекція → \`NoSuchElementException\` |
| \`static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src)\` | PECS |

### 4.4. Рекурсивне обмеження

\`abstract class Entity<SELF extends Entity<SELF>>\` з методом \`SELF withNote(String note)\`. Ланцюжок \`guestEntity.withNote("x").withNote("y")\` повертає конкретний тип без приведень.

### DesignTest: generics

| Тест | Що перевірити |
| --- | --- |
| \`intervalOfDates()\` | \`Interval<LocalDate>\`: \`contains\`, \`overlaps\` |
| \`transferPecs()\` | \`List<Suite>\` → \`List<Room>\` і → \`List<Object>\` |
| \`selfType()\` | \`withNote(...).withNote(...)\` повертає конкретний підтип |
| \`rawTypeHeapPollution()\` | \`List raw = new ArrayList<String>(); raw.add(42);\` — додавання проходить, а \`String s = strings.get(0)\` кидає \`ClassCastException\` |
| \`erasure()\` | \`new ArrayList<String>().getClass() == new ArrayList<Integer>().getClass()\` |

### 4.5. Модулі (бонус, без балів)

Додайте \`module-info.java\`, який експортує лише \`pl.mini.hotel.booking\` і \`pl.mini.hotel.model\`. Переконайтеся, що інший модуль не бачить \`public\` класів з \`pl.mini.hotel.rooms\`.

Закомітьте, позначте тегом \`lab16\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Чому Interval<T extends Comparable<T>> не можна параметризувати типом LocalDate?",
      options: [
        "LocalDate не реалізує Comparable",
        "LocalDate реалізує Comparable<ChronoLocalDate>, а не Comparable<LocalDate>; обмеження Comparable<? super T> це враховує",
        "Generics не працюють з класами java.time",
        "LocalDate є final"
      ],
      answer: 1,
      explanation: "Контраваріантне обмеження Comparable<? super T> дозволяє типу порівнюватися через свого предка — це класичний випадок PECS для «споживача» T."
    },
    {
      question: "Навіщо sealed-ієрархія Room, якщо можна просто зробити абстрактний клас?",
      options: [
        "sealed пришвидшує виклики методів",
        "Набір підкласів закритий і відомий компілятору: switch за Room може бути вичерпним без default, а нові підкласи не з'являться поза контролем автора",
        "sealed забороняє абстрактні методи",
        "Інакше не можна використовувати instanceof"
      ],
      answer: 1,
      explanation: "permits фіксує перелік прямих нащадків; кожен із них мусить бути final, sealed або non-sealed."
    },
    {
      question: "Room r = new Suite(...); і Room, і Suite оголошують static String kind(). Що поверне r.kind()?",
      options: [
        "Версію Suite — як для будь-якого перевизначеного методу",
        "Версію Room: статичні методи не перевизначаються, а приховуються, і вибір робиться за статичним типом змінної",
        "Помилку компіляції",
        "Залежить від JIT"
      ],
      answer: 1,
      explanation: "Динамічна диспетчеризація стосується лише методів екземпляра; static-методи й поля зв'язуються за оголошеним типом."
    }
  ]
};
