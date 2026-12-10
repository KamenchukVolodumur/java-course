export const lab16 = {
  id: "Lab16",
  title: "Лабораторна 16: Створення типів — система бронювання готелю",
  description: "Класи, порядок ініціалізації, Builder і незмінні типи; об'єкти-значення на records; sealed-ієрархія номерів з абстрактним класом, правилами перевизначення й приховуванням членів; protected між пакетами; інтерфейси з default-, static- і private-методами та конфліктами; enum з полями й поведінкою констант, EnumSet і EnumMap; статичні, внутрішні, локальні й анонімні класи; generics з обмеженнями, рекурсивними обмеженнями, wildcards (PECS), стиранням типів і сирими типами.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви змоделюєте ядро системи бронювання готелю. Тут немає складних алгоритмів: головне — **дизайн типів** — які члени \`private\`, а які \`protected\`, де record, а де клас, де інтерфейс, а де абстрактний клас, і чи коректно оголошено generics.

\`\`\`text
src/main/java/pl/mini/hotel/
├── HotelDemo.java
├── model/        Money, Guest, DateRange, GuestCard
├── rooms/        Room, SingleRoom, DoubleRoom, Suite
│   └── family/   FamilyRoom   (інший пакет — для перевірки protected)
├── pricing/      Season, Amenity, Billable, Discountable, PricingRule, Refundable
├── booking/      Hotel (з вкладеними типами), Booking, RefundableBooking
└── util/         Interval, Repository, Identifiable, Entity
src/test/java/pl/mini/hotel/
├── HotelTest.java            ← надано
├── DesignTest.java           ← ваш
└── rooms/RoomsTest.java      ← ваш: тести, яким потрібен доступ до protected-членів (2.4)
\`\`\`

### Правила

* Усі поля — \`private\` (або \`protected\`, якщо це обґрунтовано в коментарі). Виняток — поле \`label\` з пункту 2.4: там \`protected\` і є метою завдання.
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
      title: "Етап 1: Класи й об'єкти-значення",
      content: `
### Money — record

\`record Money(long cents, String currency)\` — сума грошей у копійках (грошах) і валюта.

| Член | Що робить | Як / обмеження |
| --- | --- | --- |
| компактний конструктор | перевіряє дані: \`cents < 0\` або \`currency == null\` → \`IllegalArgumentException\` | |
| \`static Money of(String amount, String currency)\` | створює суму з рядка: \`Money.of("12.50", "PLN")\` → \`cents = 1250\` | через \`BigDecimal\`, без \`double\` |
| \`Money plus(Money other)\` | повертає **нову** суму \`this + other\`; різні валюти → \`IllegalArgumentException\` | |
| \`Money minus(Money other)\` | повертає **нову** суму \`this − other\`; різні валюти або результат < 0 → \`IllegalArgumentException\` | |
| \`Money times(double factor)\` | повертає суму, помножену на \`factor\`, округлену до копійки: \`Money.of("10.00", "PLN").times(1.35)\` → \`13.50 PLN\` | округлення \`HALF_EVEN\` |
| \`toString()\` | сума з двома знаками після крапки і валюта: \`12.50 PLN\` | |

**Матеріал:** [Об'єкти-значення → Records](#04-value-semantics/sec-1) · [Records → Компактний конструктор](#05-records/sec-1-h0) · [Примітивні типи → BigDecimal і BigInteger](#03-primitive-types/sec-2)

### DateRange — record

\`DateRange(LocalDate from, LocalDate to)\` — період проживання \`[from, to)\`: гість заїжджає \`from\` і виїжджає \`to\`.

* компактний конструктор: \`from\` не раніше за \`to\` → \`IllegalArgumentException\`;
* \`long nights()\` — кількість ночей: з 1 по 4 березня → \`3\`;
* \`boolean overlaps(DateRange other)\` — \`true\`, якщо два періоди мають хоча б одну спільну ніч. Періоди, що лише торкаються (\`[1, 3)\` і \`[3, 5)\`), **не** перетинаються.

**Матеріал:** [Об'єкти-значення → Records](#04-value-semantics/sec-1) · [Records → Компактний конструктор](#05-records/sec-1-h0)

### Guest — клас з Builder

| Поля | |
| --- | --- |
| обов'язкові | \`firstName\`, \`lastName\`, \`email\` |
| необов'язкові | \`phone\`, \`nationality\`, \`vip\`, \`notes\` (список рядків) |

* Приватний конструктор + статичний вкладений \`Guest.Builder\` з fluent-методами.
* \`build()\` перевіряє обов'язкові поля: \`IllegalStateException("missing: email")\`.
* Клас незмінний: \`final\` поля, \`List.copyOf(notes)\`, гетери без сеттерів.
* Кожен гість отримує унікальний \`id\` зі **статичного** лічильника.

**Матеріал:** [Класи → Створення об'єктів з багатьма параметрами](#04-classes/sec-7) · [Вкладені типи → Статичні вкладені класи](#04-nested-types/sec-1)

### Порядок ініціалізації

Створіть окремий клас \`InitOrder\` (не \`Guest\`) зі статичним блоком, ініціалізатором поля, блоком екземпляра і конструктором. Кожен додає свою мітку до \`static List<String> LOG\`: \`static block\`, \`field init\`, \`instance block\`, \`constructor\`.

**Матеріал:** [Класи → Блоки ініціалізації та порядок ініціалізації](#04-classes/sec-4) · [Наслідування → Порядок ініціалізації](#04-inheritance/sec-6-h0)

### DesignTest: значення

| Тест | Що перевірити |
| --- | --- |
| \`moneyIsAValue()\` | \`Money.of("10.00", "PLN")\` і \`Money.of("10", "PLN")\` — \`assertEquals\` і \`assertNotSame\`; однаковий \`hashCode\` |
| \`moneyAsMapKey()\` | \`HashMap<Money, String>\`: \`put\` з одним екземпляром, \`get\` з іншим, рівним йому |
| \`guestIsImmutable()\` | зміна списку, переданого в \`notes(...)\`, не впливає на гостя; \`g.notes().add(...)\` → \`UnsupportedOperationException\` |
| \`initOrder()\` | після двох \`new InitOrder()\` \`LOG\` дорівнює \`[static block, field init, instance block, constructor, field init, instance block, constructor]\` |

> **Зверніть увагу:** створюйте \`InitOrder\` лише в цьому тесті. Статичний блок виконується один раз за запуск JVM: якщо клас уже завантажив інший тест, \`LOG\` буде іншим.

**Матеріал:** [Об'єкти-значення → Ідентичність і значення](#04-value-semantics/sec-0) · [Класи → Незмінні класи](#04-classes/sec-8)
`
    },
    {
      title: "Етап 2: Наслідування й sealed-ієрархія",
      content: `
\`\`\`text
Room (sealed, abstract)
├── SingleRoom (final)
├── DoubleRoom (non-sealed) ── FamilyRoom   (пакет rooms.family)
└── Suite (final)
\`\`\`

### 2.1. Room

* Поля \`private final String number\`, \`private final int capacity\`.
* Конструктор \`protected Room(String number, int capacity)\`: порожній номер або \`capacity <= 0\` → \`IllegalArgumentException\`.
* \`protected abstract Money baseNightlyPrice()\` — ціна за ніч для типу номера: \`SingleRoom\` 200 PLN, \`DoubleRoom\` 320 PLN, \`FamilyRoom\` 400 PLN, \`Suite\` 750 PLN.
* **Шаблонний метод** \`public final Money priceFor(DateRange range, Season season)\` — повертає вартість проживання: базова ціна × кількість ночей × коефіцієнт сезону. Наприклад, \`DoubleRoom\` на 2 ночі в \`HIGH\` → \`320 × 2 × 1.35 = 864.00 PLN\`.

**Матеріал:** [Наслідування → Абстрактні класи](#04-inheritance/sec-3) · [Наслідування → final і sealed](#04-inheritance/sec-5)

### 2.2. protected між пакетами

* \`protected String describeExtras()\` у \`Room\` повертає \`""\` — додаткові можливості номера текстом. Перевизначають його:
  * \`Suite\` — \`"butler"\`, якщо є дворецький, інакше \`""\`;
  * \`FamilyRoom\` — викликає \`super.describeExtras()\` і дописує \`"cots: 2"\` (дитячі ліжечка).

  \`SingleRoom\` і \`DoubleRoom\` його не перевизначають.
* \`FamilyRoom\` лежить в іншому пакеті (\`rooms.family\`). Це дозволено, бо \`DoubleRoom\` є \`non-sealed\`.

**Експеримент.** \`protected\`-член, оголошений в іншому пакеті, підклас бачить не через будь-яке посилання. У \`FamilyRoom\` додайте метод, який викликає \`describeExtras()\` трьома способами:

| Виклик всередині \`FamilyRoom\` | Компілюється? | Чому |
| --- | --- | --- |
| \`super.describeExtras()\` або \`this.describeExtras()\` | так | виклик на власному об'єкті підкласу |
| \`new FamilyRoom("402").describeExtras()\` | так | посилання має тип самого підкласу — \`FamilyRoom\` |
| \`Room other = new SingleRoom("101"); other.describeExtras();\` | **ні** | з іншого пакета \`protected\`-член доступний лише через посилання типу підкласу, а не \`Room\` |

Рядок, що не компілюється, залиште закоментованим з поясненням.

**Матеріал:** [Модифікатори доступу → Особливості protected](#04-access-modifiers/sec-1)

### 2.3. Коваріантний тип повернення

\`Room copyWithNumber(String number)\` у \`Room\` повертає копію номера того самого типу з тими самими параметрами, але з іншим номером кімнати (\`new Suite("301", true).copyWithNumber("302")\` — люкс \`302\` з дворецьким); \`Suite\` перевизначає його з типом повернення \`Suite\`. Перевірка: \`Suite s2 = suite.copyWithNumber("502");\` компілюється без приведення.

Перевизначають метод **усі чотири** класи, кожен зі своїм типом повернення: \`SingleRoom\`, \`DoubleRoom\`, \`FamilyRoom\`, \`Suite\`. Компілятор не змусить це зробити \`FamilyRoom\`: реалізацію вона вже успадковує від \`DoubleRoom\`. Але без власної версії копія сімейного номера стане звичайним \`DoubleRoom\`.

**Матеріал:** [Наслідування → Правила перевизначення](#04-inheritance/sec-2-h0)

### 2.4. Приховування

Мета пункту — побачити, що поля й статичні методи **не перевизначаються, а приховуються**. Для звичайного методу версію обирає **реальний об'єкт** під час виконання. Для поля і \`static\`-методу її обирає **тип змінної**, відомий під час компіляції.

Додайте в \`Room\` і \`Suite\` по члену кожного виду:

| Член | У \`Room\` | У \`Suite\` | Що це |
| --- | --- | --- | --- |
| \`public static String kind()\` | повертає \`"room"\` | повертає \`"suite"\` | приховування статичного методу; \`@Override\` поставити не можна — це помилка компіляції |
| поле \`protected String label\` | ініціалізоване одним значенням, наприклад \`"room label"\` | **власне** поле з тим самим іменем та іншим значенням, наприклад \`"suite label"\` | приховування поля: в об'єкті \`Suite\` тепер **два** поля \`label\` |
| \`toString()\` | — (успадкований від \`Object\` або свій) | перевизначений, наприклад \`"Suite 501"\` | звичайне перевизначення — для контрасту |

Очікувана поведінка для \`Room r = new Suite("501", true);\`:

| Вираз | Результат | Чому |
| --- | --- | --- |
| \`r.label\` | \`"room label"\` | поле обирається за типом змінної (\`Room\`) |
| \`((Suite) r).label\` | \`"suite label"\` | той самий об'єкт, але вираз має тип \`Suite\` |
| \`r.kind()\` | \`"room"\` | статичний метод обирається за типом змінної, а не за об'єктом (компілятор попередить, що так викликати статичний метод не варто) |
| \`r.toString()\` | версія \`Suite\` | звичайний метод обирається за реальним об'єктом |

> **Зверніть увагу:** \`label\` — \`protected\`, тож \`r.label\` компілюється лише в пакеті \`pl.mini.hotel.rooms\` або в підкласі. Тому тест \`hiding()\` розмістіть у \`src/test/java/pl/mini/hotel/rooms/RoomsTest.java\`.

**Матеріал:** [Наслідування → Приховування членів](#04-inheritance/sec-4)

### 2.5. Пастка конструктора

Пункт показує, чому конструктор не повинен викликати методи, які можна перевизначити. Об'єкт \`FamilyRoom\` будується згори донизу: спершу відпрацьовує конструктор \`Room\`, і лише **після** нього ініціалізуються поля \`FamilyRoom\`. Якщо конструктор \`Room\` викличе перевизначений метод, той побачить поля підкласу ще з нульовими значеннями.

1. **Відтворіть баг.**
   * У \`FamilyRoom\` замініть сталий рядок \`"cots: 2"\` на поле \`private int cots = 2;\` і використовуйте його в \`describeExtras()\`: \`... + "cots: " + cots\`.
   * У \`Room\` додайте поле \`private final String extrasAtCreation\`, яке конструктор заповнює викликом \`describeExtras()\`, і метод \`String extrasAtCreation()\`, що повертає це поле.
   * Поле \`cots\` **не** робіть \`final\`. \`private final int cots = 2\` — це константа часу компіляції: компілятор підставить \`2\` напряму, і пастка не спрацює.
2. **Тест на баг.** \`new FamilyRoom("401").extrasAtCreation()\` містить \`cots: 0\`, а не \`cots: 2\`. Тест проходить — він фіксує, що баг справді є.
3. **Виправте.** Приберіть поле \`extrasAtCreation\` і виклик \`describeExtras()\` з конструктора \`Room\`. Метод \`extrasAtCreation()\` тепер просто повертає \`describeExtras()\` у момент виклику, коли об'єкт уже повністю створено.
4. **Оновіть тест.** Той самий виклик тепер має містити \`cots: 2\`.

**Матеріал:** [Наслідування → Конструктори та порядок ініціалізації](#04-inheritance/sec-6)

### 2.6. summary(Room)

\`String summary(Room r)\` у \`HotelDemo\` повертає короткий опис номера, свій для кожного з чотирьох типів; для люксу з дворецьким — окремий опис. Формат рядків вільний, наприклад \`"single 101"\`, \`"family 401"\`, \`"suite 501 with butler"\`.

Напишіть два методи з однаковою поведінкою:

| Метод | Як | На що звернути увагу |
| --- | --- | --- |
| \`summaryInstanceof(Room r)\` | ланцюжок \`if\` з \`instanceof\` зі зразком: \`if (r instanceof Suite s && s.hasButler())\` | перевіряйте \`FamilyRoom\` **раніше** за \`DoubleRoom\`, бо сімейний номер теж є \`DoubleRoom\`. Наприкінці потрібен \`throw\`: компілятор не знає, що всі випадки розібрано |
| \`summary(Room r)\` | \`switch\` зі зразками **без** \`default\` | вичерпність гарантує \`sealed\`: досить випадків для \`SingleRoom\`, \`DoubleRoom\` і \`Suite\`. Люкс з дворецьким — \`case Suite s when s.hasButler()\` перед \`case Suite s\`. \`case FamilyRoom\` має стояти **перед** \`case DoubleRoom\`, інакше помилка компіляції: попередній випадок «поглинає» наступний |

**Матеріал:** [Зіставлення зі зразком → Вичерпність і sealed-ієрархії](#05-pattern-matching/sec-5) · [Наслідування → Оператор instanceof](#04-inheritance/sec-1-h0)

### DesignTest: наслідування

| Тест | Що перевірити |
| --- | --- |
| \`hiding()\` | усі рядки таблиці з пункту 2.4 для \`Room r = new Suite(...)\`: \`r.label\` і \`r.kind()\` — версія \`Room\`, \`((Suite) r).label\` — версія \`Suite\`, \`r.toString()\` — версія \`Suite\`. Тест — у \`RoomsTest\` (пакет \`pl.mini.hotel.rooms\`) |
| \`constructorTrap()\` | з пункту 2.5 |
| \`summaryIsExhaustive()\` | \`summary\` і \`summaryInstanceof\` для кожного з чотирьох типів номерів і для люксу з дворецьким; обидва методи дають однаковий результат |

**Матеріал:** [Наслідування → Поліморфізм](#04-inheritance/sec-1) · [Наслідування → Віртуальні методи](#04-inheritance/sec-2)
`
    },
    {
      title: "Етап 3: Інтерфейси й перелічення",
      content: `
### 3.1. Season

\`enum Season { LOW(0.8), MID(1.0), HIGH(1.35); }\` — поле \`multiplier\`, конструктор і \`static Season of(LocalDate date)\`:

| Період | Сезон |
| --- | --- |
| червень–серпень, 20.12–10.01 | \`HIGH\` |
| листопад, березень | \`LOW\` |
| решта | \`MID\` |

**Матеріал:** [Перелічення (enum) → Поля, конструктори й методи](#04-enums/sec-2) · [Перелічення (enum) → Enum у switch](#04-enums/sec-4)

### 3.2. Amenity

\`enum Amenity { WIFI, PARKING, BREAKFAST, SPA }\` з абстрактним \`Money dailyCost()\`. Кожна константа реалізує його **у своєму тілі** (WIFI — 0, PARKING — 30, BREAKFAST — 45, SPA — 120 PLN за день).

Номер має набір зручностей \`EnumSet<Amenity> amenities\`. Як номер його отримує:

* у \`Room\` — поле \`private final EnumSet<Amenity> amenities\` і другий конструктор \`protected Room(String number, int capacity, EnumSet<Amenity> amenities)\`, який зберігає **копію** набору (\`EnumSet.copyOf\`). Наявний конструктор делегує йому з \`EnumSet.noneOf(Amenity.class)\`;
* кожен підклас отримує додатковий конструктор із набором, наприклад \`new SingleRoom("101", EnumSet.of(WIFI, SPA))\`;
* гетер \`amenities()\` повертає копію, щоб набір не змінили ззовні.

Додайте до \`Room\`:

| Метод | Що робить | Через |
| --- | --- | --- |
| \`EnumSet<Amenity> missingAmenities()\` | повертає зручності, яких у номері **немає**: номер з \`{WIFI, SPA}\` → \`[PARKING, BREAKFAST]\` | \`EnumSet.complementOf\` |
| \`static EnumSet<Amenity> paidAmenities()\` | повертає всі платні зручності: \`[PARKING, BREAKFAST, SPA]\` | \`EnumSet.range(PARKING, SPA)\` |
| номер без зручностей | має порожній набір, а не \`null\` | \`EnumSet.noneOf\` |

**Матеріал:** [Перелічення (enum) → Поведінка окремих констант](#04-enums/sec-3) · [Перелічення (enum) → Набори прапорців: EnumSet](#04-enums/sec-5)

### 3.3. Заповненість

\`Map<Season, Integer> occupancy()\` у \`Hotel\` повертає, скільки бронювань припадає на кожен сезон (за днем заїзду). Результат — \`EnumMap<Season, Integer>\`.

* Рахуються бронювання \`Hotel.Reservation\`, зроблені через \`book(...)\` (пункт 4.1).
* Сезону без бронювань у результаті **немає** (а не \`0\`): одне бронювання в липні → \`{HIGH=1}\`.

**Матеріал:** [Перелічення (enum) → EnumMap](#04-enums/sec-6)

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

* \`Billable.describe()\` повертає \`"total 810.00 PLN"\`; \`Billable.of(m)\` створює \`Billable\`, у якого \`total()\` дорівнює \`m\`.
* \`Discountable.describe()\` повертає \`"discount 10%"\`.
* \`Booking.total()\` — ціна номера за період (сезон — за днем заїзду) мінус знижка: \`SingleRoom\`, 3 ночі в липні, знижка 10% → \`729.00 PLN\`.

\`Booking implements Billable, Discountable\` — конфлікт двох \`describe()\`. \`Booking.describe()\` має повертати обидві частини: \`"total 729.00 PLN; discount 10%"\`. Поєднайте їх через \`Billable.super.describe()\` і \`Discountable.super.describe()\`.

**Матеріал:** [Інтерфейси → Методи за замовчуванням (default)](#04-interfaces/sec-2) · [Інтерфейси → Конфлікти default-методів](#04-interfaces/sec-2-h0)

### 3.5. PricingRule

\`\`\`java
@FunctionalInterface
interface PricingRule {
    Money apply(Money price, Booking b);
    default PricingRule andThen(PricingRule next) { ... }
}
\`\`\`

\`apply\` повертає ціну після застосування правила до бронювання \`b\`. \`andThen(next)\` повертає правило, яке спершу застосовує \`this\`, а потім \`next\` до вже зміненої ціни.

Складіть у ланцюжок правила «−10% для VIP» і «−15% за 7+ ночей»: для VIP на тиждень ціна 1000 PLN → \`765.00 PLN\`, для звичайного гостя на 2 ночі — без змін.

* Правила створіть лямбдами в \`HotelDemo\`.
* «VIP» — \`b.guest().vip()\`; «7+ ночей» — \`b.range().nights() >= 7\`.
* Якщо умова правила не виконується, правило повертає ціну без змін.

**Матеріал:** [Інтерфейси → Маркерні та функціональні інтерфейси](#04-interfaces/sec-5) · [Функціональні інтерфейси й лямбди → Композиція функцій](#05-functional-interfaces/sec-2)

### 3.6. Refundable

Маркерний інтерфейс \`Refundable\` у пакеті \`pricing\` — без жодного методу. Він лише позначає бронювання, за яке гостю повертають усі гроші.

* Створіть \`RefundableBooking extends Booking implements Refundable\` у пакеті \`booking\`. Він нічого не перевизначає, лише має позначку.
* \`Money Booking.cancel()\` повертає суму, яку отримає гість при скасуванні: повну \`total()\`, якщо \`this instanceof Refundable\`, і 50% \`total()\` для звичайного \`Booking\`.

**Матеріал:** [Інтерфейси → Маркерні та функціональні інтерфейси](#04-interfaces/sec-5)

### DesignTest: перелічення

| Тест | Що перевірити |
| --- | --- |
| \`enumBasics()\` | \`Amenity.valueOf("SPA")\`, \`values().length\`, \`SPA.name()\`, \`SPA.ordinal()\`; \`valueOf("spa")\` → \`IllegalArgumentException\` |
| \`enumSets()\` | \`missingAmenities()\` і \`paidAmenities()\` для конкретного номера |
| \`describeConflict()\` | \`booking.describe()\` містить обидві частини |
| \`refund()\` | повна і часткова сума скасування |

**Матеріал:** [Перелічення (enum) → Вбудовані методи](#04-enums/sec-1)
`
    },
    {
      title: "Етап 4: Вкладені типи й generics",
      content: `
### 4.1. Hotel — чотири види вкладених класів

| Вид | Клас | Для чого | Вимоги |
| --- | --- | --- | --- |
| статичний вкладений | \`Hotel.Floor(int number, List<Room> rooms)\` | поверх і його номери; \`List<Floor> floors()\` групує номери за першою цифрою номера кімнати, номери на поверсі відсортовані | record, не потребує екземпляра \`Hotel\` |
| внутрішній | \`Hotel.Reservation\` | бронювання гостя на номер і період; \`toString\` містить назву готелю | \`toString\` використовує \`Hotel.this.name\` |
| локальний | \`class Candidate implements Comparable<Candidate>\` у \`findAvailable(DateRange range, int guests)\` | \`findAvailable\` повертає вільні на цей період номери з місткістю ≥ \`guests\`, від найдешевшого | сортування за ціною; захоплює effectively final \`range\` |
| анонімний | \`Comparator<Room>\` за номером кімнати | порядок номерів у \`floors()\` | потім замініть на \`Comparator.comparing\` |

\`Reservation book(Guest guest, String roomNumber, DateRange range)\` бронює номер і повертає бронювання. Невідомий номер → \`IllegalArgumentException\`; номер уже зайнятий на період, що перетинається → \`IllegalStateException\`.

**Reservation і Booking — різні речі.** \`Reservation\` — запис у журналі готелю: хто, який номер, на які дати. Його повертає \`book(...)\`, за ним перевіряється зайнятість номерів (\`book\`, \`findAvailable\`) і рахується \`occupancy()\`. \`Booking\` з етапу 3 — це рахунок: ціна, знижка, повернення коштів. З \`Hotel\` він не пов'язаний.

Деталі:

* \`Reservation\` має поля \`guest\`, \`room\`, \`range\` і гетери. \`toString()\` → \`"Grand: 101 for Ann Smith 2025-07-01..2025-07-04"\`, де \`Grand\` — назва готелю (\`Hotel.this.name\`).
* \`addRoom(Room room)\` додає номер до готелю; \`book\` шукає номер за \`number()\`.
* Номер вільний на період, якщо жодне його бронювання не перетинається з цим періодом (\`DateRange.overlaps\`).
* \`findAvailable\` сортує номери за ціною \`room.priceFor(range, Season.of(range.from()))\`. Локальний клас \`Candidate\` зберігає номер і обчислює цю ціну через захоплений \`range\`; \`compareTo\` порівнює ціни в копійках (\`cents()\`).
* Анонімний \`Comparator\`: спершу напишіть його й переконайтеся, що \`floors()\` працює. Потім замініть на \`Comparator.comparing(Room::number)\`, а анонімну версію залиште поруч у коментарі.

У \`HotelDemo\` створіть \`Reservation\` ззовні через \`hotel.new Reservation(...)\`. \`HotelDemo\` лежить в іншому пакеті, тож конструктор \`Reservation\` має бути \`public\`. Таке бронювання не потрапляє в журнал готелю — це лише демонстрація синтаксису.

**Матеріал:** [Вкладені типи → Статичні вкладені класи](#04-nested-types/sec-1) · [Вкладені типи → Внутрішні класи](#04-nested-types/sec-2) · [Вкладені типи → Локальні класи](#04-nested-types/sec-3) · [Вкладені типи → Анонімні класи](#04-nested-types/sec-4)

### 4.2. Repository

\`\`\`java
interface Identifiable<ID extends Comparable<ID>> { ID id(); }

class Repository<ID extends Comparable<ID>, T extends Identifiable<ID>> {
    void save(T item);                      // зберегти; повторне збереження з тим самим id замінює елемент
    Optional<T> findById(ID id);            // елемент з таким id або Optional.empty()
    List<T> findAll(Predicate<? super T> filter);   // усі елементи, що задовольняють filter
    List<T> sorted();                       // усі елементи за зростанням id
}
\`\`\`

Сховище об'єктів з ідентифікатором у пам'яті. Використайте його для гостей і номерів. Для цього обидва класи мають реалізувати \`Identifiable\`:

| Клас | Оголошення | \`id()\` повертає |
| --- | --- | --- |
| \`Guest\` | \`implements Identifiable<Long>\` | \`id\` з лічильника (етап 1) |
| \`Room\` | \`implements Identifiable<String>\` | \`number()\` |

> **Пастка:** у стартері \`Guest.id()\` повертає \`long\`, а \`Identifiable<Long>.id()\` — \`Long\`. Примітивний \`long\` не є підтипом \`Long\`, тому таке перевизначення не компілюється. Змініть тип повернення \`Guest.id()\` на \`Long\`.

**Матеріал:** [Generics → Узагальнені класи](#04-generics/sec-2) · [Generics → Обмеження типів](#04-generics/sec-4)

### 4.3. Interval і узагальнені методи

| Оголошення | Що робить | Вимоги |
| --- | --- | --- |
| \`record Interval<T extends Comparable<? super T>>(T from, T to)\` | проміжок \`[from, to)\` будь-яких порівнюваних значень. \`contains(T v)\` — \`true\`, якщо \`from ≤ v < to\`; \`overlaps(Interval<T> other)\` — \`true\`, якщо проміжки мають спільну частину (дотик кінцями не рахується) | має працювати з \`LocalDate\` |
| \`static <T extends Comparable<? super T>> T max(Collection<? extends T> items)\` | повертає найбільший елемент колекції: \`max(List.of(3, 9, 4))\` → \`9\`; порожня колекція → \`NoSuchElementException\` | |
| \`static <T> void transfer(Collection<? super T> dst, Collection<? extends T> src)\` | додає всі елементи \`src\` до \`dst\` | PECS |

**Матеріал:** [Generics → Узагальнені методи](#04-generics/sec-3) · [Generics → Правило PECS](#04-generics/sec-7-h2)

### 4.4. Рекурсивне обмеження

\`abstract class Entity<SELF extends Entity<SELF>>\` — базовий клас для сутностей з примітками:

* поле \`private final List<String> notes\` і гетер \`notes()\`, що повертає незмінну копію;
* \`protected abstract SELF self()\` — підклас повертає \`this\` свого типу;
* \`SELF withNote(String note)\` додає примітку до **цієї ж** сутності й повертає \`self()\`, тобто конкретний підтип. Тому виклики можна з'єднувати.

Створіть підклас \`GuestCard extends Entity<GuestCard>\` у пакеті \`model\` — картку гостя з полем \`Guest guest\` і методом, якого немає в \`Entity\`, наприклад \`boolean isVip()\`. Ланцюжок \`card.withNote("x").withNote("y").isVip()\` компілюється без приведень. Саме це й показує рекурсивне обмеження: без нього \`withNote\` повертав би \`Entity\`, і \`isVip()\` був би недоступний.

**Матеріал:** [Generics → Рекурсивні обмеження](#04-generics/sec-5)

### DesignTest: generics

| Тест | Що перевірити |
| --- | --- |
| \`intervalOfDates()\` | \`Interval<LocalDate>\`: \`contains\`, \`overlaps\` |
| \`transferPecs()\` | \`List<Suite>\` → \`List<Room>\` і → \`List<Object>\` |
| \`selfType()\` | \`GuestCard\`: \`withNote(...).withNote(...)\` повертає \`GuestCard\`, обидві примітки є в \`notes()\` |
| \`rawTypeHeapPollution()\` | \`List<String> strings = new ArrayList<>(); List raw = strings; raw.add(42);\` — додавання проходить (лише попередження компілятора), а \`String s = strings.get(0)\` кидає \`ClassCastException\` |
| \`erasure()\` | \`new ArrayList<String>().getClass() == new ArrayList<Integer>().getClass()\` |

**Матеріал:** [Generics → Інваріантність](#04-generics/sec-6) · [Generics → Стирання типів](#04-generics/sec-8)

### 4.5. Модулі (бонус)

Додайте \`module-info.java\`, який експортує лише \`pl.mini.hotel.booking\` і \`pl.mini.hotel.model\`. Переконайтеся, що інший модуль не бачить \`public\` класів з \`pl.mini.hotel.rooms\`.

Як перевірити:

* найпростіше — зберіть jar (\`mvn package\`) і виконайте \`jar --describe-module --file target/<назва>.jar\`: у рядках \`exports\` мають бути лише два пакети;
* повна перевірка — окремий Maven-модуль з \`requires\` на ваш модуль. У ньому \`import pl.mini.hotel.rooms.Room;\` не компілюється, хоча клас \`public\`.

Закомітьте, позначте тегом \`lab16\` і запуште.

**Матеріал:** [Модифікатори доступу → Модулі — інкапсуляція на рівні бібліотек](#04-access-modifiers/sec-3) · [Модулі й завантажувачі класів → Модулі JPMS](#08-modules-classloaders/sec-6)
`
    }
  ]
};
