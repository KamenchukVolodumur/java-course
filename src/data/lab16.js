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
├── pricing/      Season, Amenity, Billable, Discountable, PricingRule
├── booking/      Hotel (з вкладеними типами), Booking
└── util/         Interval, Repository, Identifiable, Entity
\`\`\`

### Правила

* Усі поля — \`private\` (або \`protected\`, якщо це обґрунтовано в коментарі).
* Сеттерів немає взагалі: об'єкти або незмінні, або змінюються лише через методи предметної області (\`checkIn\`, \`cancel\`, ...).
* \`HotelDemo\` демонструє кожну вимогу; питання ❓ — у \`NOTES.md\`.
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
### Money і DateRange — records

* \`Money(long cents, String currency)\` — валідація в компактному конструкторі, фабрика \`Money.of("12.50", "PLN")\` (через \`BigDecimal\`, без \`double\`), \`plus\`, \`minus\` (результат < 0 → виняток), \`times(double factor)\` з округленням \`HALF_EVEN\`, \`toString()\` → \`12.50 PLN\`. Різні валюти → \`IllegalArgumentException\`.
* \`DateRange(LocalDate from, LocalDate to)\` — \`from < to\`, \`long nights()\`, \`boolean overlaps(DateRange other)\`.

❓ Поясніть, чому \`Money.of("10.00", "PLN").equals(Money.of("10", "PLN"))\` — \`true\`, а \`==\` між ними — \`false\`, і чому для \`Money\` важлива саме рівність за значенням. Які класи JDK є value-based (\`LocalDate\`, \`Integer\`, \`Optional\`, ...) і чому їх не можна використовувати для \`synchronized\` і порівнювати через \`==\`?

### Guest — клас з Builder

Гість має обов'язкові \`firstName\`, \`lastName\`, \`email\` і необов'язкові \`phone\`, \`nationality\`, \`vip\`, \`notes\` (список рядків).

* Приватний конструктор, статичний вкладений клас \`Guest.Builder\` з fluent-методами і \`build()\`, який перевіряє обов'язкові поля (\`IllegalStateException("missing: email")\`).
* Клас незмінний: \`final\` поля, \`List.copyOf(notes)\` (захисна копія), гетери без сеттерів.
* Кожен гість отримує унікальний \`id\` зі **статичного** лічильника.

### Порядок ініціалізації

Додайте в \`Guest\` статичний блок, блок ініціалізації екземпляра, ініціалізатор поля і конструктор, кожен з яких друкує рядок (\`static block\`, \`field init\`, \`instance block\`, \`constructor\`). ❓ Передбачте вивід для створення двох гостей і перевірте. Потім видаліть ці рядки з фінальної версії.

❓ Чому \`finalize()\` не можна використовувати для звільнення ресурсів і що його замінює (одне речення, деталі — у лабораторній 17)?
`
    },
    {
      title: "Етап 2: Наслідування й sealed-ієрархія (3 б.)",
      content: `
\`\`\`text
Room (sealed, abstract)
├── SingleRoom (final)
├── DoubleRoom (non-sealed) ── FamilyRoom
└── Suite (final)
\`\`\`

* \`Room\` має \`private final String number\`, \`private final int capacity\` і \`protected Room(String number, int capacity)\` з валідацією.
* Абстрактний \`protected abstract Money baseNightlyPrice()\` і **шаблонний метод** \`public final Money priceFor(DateRange range, Season season)\` = базова ціна × ночі × коефіцієнт сезону.
* \`protected\` метод \`Room.describeExtras()\` (повертає \`""\`) перевизначають підкласи. \`FamilyRoom\` лежить в **іншому** пакеті (\`rooms.family\`) — це дозволено, бо \`DoubleRoom\` є \`non-sealed\`. ❓ Покажіть, що \`FamilyRoom\` може викликати \`super.describeExtras()\` і \`this.describeExtras()\`, але **не** \`someOtherRoom.describeExtras()\` для довільного \`Room\`, а \`HotelDemo\` не може викликати його взагалі. Поясніть це правило \`protected\`.
* \`Suite\` перевизначає метод \`Room copyWithNumber(String number)\` з **коваріантним** типом повернення \`Suite\`.
* ❓ Правила перевизначення: спробуйте (і закоментуйте з поясненням) у підкласі (а) звузити видимість \`public\` → \`protected\`, (б) додати \`throws Exception\` до методу без \`throws\`, (в) перевизначити \`static\` метод. Що скаже компілятор у кожному випадку?
* Приховування: оголосіть \`public static String kind()\` у \`Room\` і в \`Suite\`, а також поле \`protected String label = "room"\` в обох. Покажіть, що для \`Room r = new Suite(...)\` виклик \`r.kind()\` і \`r.label\` беруть версію \`Room\`, а \`r.toString()\` — версію \`Suite\`.
* Пастка конструктора: якщо конструктор \`Room\` викликає перевизначуваний \`describeExtras()\`, а \`FamilyRoom\` використовує в ньому своє поле — що буде надруковано? ❓ Продемонструйте \`null\`/\`0\` і виправте (метод \`final\`/\`private\` або виклик після конструювання).
* \`String summary(Room r)\` у \`HotelDemo\` — через \`instanceof\` зі зразком (\`if (r instanceof Suite s && s.hasButler())\`) і через \`switch\` з вичерпністю **без** \`default\` (завдяки \`sealed\`).
`
    },
    {
      title: "Етап 3: Інтерфейси й перелічення (2 б.)",
      content: `
### enum

* \`enum Season { LOW(0.8), MID(1.0), HIGH(1.35); }\` — поле \`multiplier\`, конструктор, статичний метод \`Season of(LocalDate date)\` (червень–серпень і 20.12–10.01 — HIGH, листопад і березень — LOW, решта — MID).
* \`enum Amenity { WIFI, PARKING, BREAKFAST { ... }, SPA { ... } }\` — абстрактний метод \`Money dailyCost()\`, кожна константа реалізує його **у своєму тілі** (WIFI — 0, BREAKFAST — 45 PLN тощо).
* Номер має \`EnumSet<Amenity> amenities\`. Покажіть \`EnumSet.of\`, \`EnumSet.range\`, \`EnumSet.complementOf\` («чого немає в номері»), \`EnumSet.noneOf\`.
* \`Hotel\` рахує заповненість \`EnumMap<Season, Integer>\`. ❓ Чому \`EnumSet\` і \`EnumMap\` ефективніші за \`HashSet\`/\`HashMap\` з тими самими ключами?
* Використайте \`values()\`, \`valueOf("SPA")\`, \`ordinal()\`, \`name()\`, і поясніть, чому \`ordinal()\` не можна зберігати в базі даних.

### Інтерфейси

* \`interface Billable { Money total(); default String describe() { return "total " + total(); } static Billable of(Money m) { ... } }\` — зі **статичною** фабрикою і \`private\` допоміжним методом форматування.
* \`interface Discountable { int discountPercent(); default String describe() { ... } }\`.
* \`Booking implements Billable, Discountable\` — конфлікт двох \`describe()\`: розв'яжіть, поєднавши обидва через \`Billable.super.describe()\` і \`Discountable.super.describe()\`.
* \`@FunctionalInterface interface PricingRule { Money apply(Money price, Booking b); default PricingRule andThen(PricingRule next) { ... } }\` — правила «−10% для VIP», «−15% за 7+ ночей» компонуються в ланцюжок.
* Маркерний інтерфейс \`Refundable\` для бронювань, які можна скасувати безкоштовно. ❓ Чим він кращий або гірший за анотацію \`@Refundable\`? Коли ви обрали б абстрактний клас замість інтерфейсу?
`
    },
    {
      title: "Етап 4: Вкладені типи й generics (3 б.)",
      content: `
### Hotel — чотири види вкладених класів

* **Статичний вкладений** \`Hotel.Floor(int number, List<Room> rooms)\` — record, не потребує екземпляра \`Hotel\`.
* **Внутрішній** клас \`Hotel.Reservation\` — має доступ до приватних полів готелю (\`Hotel.this.name\` у \`toString\`). Створюється всередині \`Hotel.book(...)\`; ззовні — ❓ покажіть синтаксис \`hotel.new Reservation(...)\` і поясніть, чому внутрішній клас може спричинити витік пам'яті.
* **Локальний** клас усередині \`List<Room> findAvailable(DateRange range, int guests)\` — \`class Candidate implements Comparable<Candidate>\` для сортування за ціною; він захоплює effectively final параметр \`range\`.
* **Анонімний** клас \`Comparator<Room>\` за номером кімнати — потім замініть на лямбду і \`Comparator.comparing\`. ❓ Що анонімний клас може, а лямбда — ні (власні поля, \`this\`)?

### Generics

* \`interface Identifiable<ID extends Comparable<ID>> { ID id(); }\`.
* \`class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>>\` — \`save(T)\`, \`Optional<T> findById(ID)\`, \`List<T> findAll(Predicate<? super T> filter)\`, \`List<T> sorted()\` (за \`id\`). Використайте для гостей (\`Long\`) і номерів (\`String\`).
* \`record Interval<T extends Comparable<? super T>>(T from, T to)\` з \`contains(T)\` і \`overlaps(Interval<T>)\`. ❓ Змініть обмеження на \`T extends Comparable<T>\` і спробуйте створити \`Interval<LocalDate>\` — поясніть помилку.
* Узагальнений метод \`static <T extends Comparable<? super T>> T max(Collection<? extends T> items)\`.
* PECS: \`static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src)\`. Покажіть, що можна перенести \`List<Suite>\` у \`List<Room>\` і в \`List<Object>\`, але не навпаки.
* Рекурсивне обмеження: \`abstract class Entity<SELF extends Entity<SELF>>\` з методом \`SELF withNote(String note)\`, щоб \`guestEntity.withNote("x").withNote("y")\` повертав конкретний тип без приведень.
* ❓ Стирання типів і сирі типи: поясніть, чому не компілюються \`new T[10]\`, \`x instanceof List<String>\` і перевантаження \`void f(List<String>)\` + \`void f(List<Integer>)\`. Створіть сирий \`List raw = new ArrayList<String>(); raw.add(42);\` — де і яким винятком це «вибухне»?

### Модифікатори доступу на рівні модуля (бонус, без балів)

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
