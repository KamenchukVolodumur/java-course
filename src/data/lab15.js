export const lab15 = {
  id: "Lab15",
  title: "Лабораторна 15: Основи мови — бібліотека текстових і числових утиліт TextKit",
  description: "Примітивні типи, перетворення й переповнення, BigDecimal і BigInteger, char і Unicode, автоупакування; методи String, String Pool, StringBuilder, екранування, текстові блоки й форматування; масиви, клас Arrays, коваріантність і varargs; toString/equals/hashCode/clone; switch у всіх формах, мітки, var, final, передавання параметрів, перевантаження, пакети й статичний імпорт.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви напишете невелику бібліотеку утиліт **TextKit**: кожен метод — маленька задача на конкретну тему розділу «Основи мови». Крім методів бібліотеки, ви пишете власний тест \`PitfallsTest\`: у ньому кожна «пастка» мови зафіксована як \`assertEquals\`/\`assertThrows\` з правильним очікуваним значенням.

\`\`\`text
src/main/java/pl/mini/textkit/
├── TextKitDemo.java          ← main: викликає все й друкує результати
├── TextKitChecks.java        ← надано: перевірки до етапів (розкоментовуйте по черзі)
├── numbers/   Numbers.java, package-info.java
├── text/      Strings.java, package-info.java
├── arrays/    ArrayTools.java, Point.java, Polygon.java, package-info.java
└── lang/      Describer.java, Params.java, package-info.java
src/test/java/pl/mini/textkit/
├── TextKitTest.java          ← надано
└── PitfallsTest.java         ← ваш
\`\`\`

### Правила

* Класи-утиліти — \`final\` з приватним конструктором і лише \`static\`-методами.
* Без Stream API (крім \`String.codePoints()\`/\`chars()\` на етапі 1) і без сторонніх бібліотек.
* Кожен метод перевіряйте в \`TextKitChecks\`: після етапу розкоментуйте його блок \`STAGE N\` і запустіть \`main\`.
* \`PitfallsTest\`: спочатку впишіть очікуване значення, **потім** запустіть тест. Якщо впав — розберіться і виправте очікування.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
byte b = (byte) 200;                  // -56: звужувальне перетворення відкидає старші біти
int big = Math.addExact(a, b);        // ArithmeticException замість тихого переповнення
BigDecimal x = new BigDecimal("0.1"); // з рядка! new BigDecimal(0.1) успадковує похибку double
Integer i1 = 127, i2 = 127;           // i1 == i2 → true (кеш -128..127), для 128 → false
"🦔".length();                        // 2: емодзі займає дві char (сурогатна пара)
\`\`\`

\`\`\`java
var sb = new StringBuilder();
for (String w : words) sb.append(w).append(", ");
sb.setLength(Math.max(0, sb.length() - 2));      // прибрати останню кому

String json = """
    {"name": "%s",\\
     "age": %d}
    """.formatted(name, age);                    // \\ — без переносу рядка
\`\`\`

\`\`\`java
String r = switch (o) {                          // зіставлення зі зразком (Java 21)
    case null -> "null";
    case Integer n when n < 0 -> "negative";
    case Integer n -> "int";
    case String s -> "string " + s.length();
    default -> "other";
};
\`\`\`
`
    },
    {
      title: "Етап 1: Числа, перетворення і Unicode",
      content: `
### Numbers

Клас \`pl.mini.textkit.numbers.Numbers\`. Використайте \`import static java.lang.Math.*;\`.

**Цілі числа і переповнення**

| Метод | Вимоги |
| --- | --- |
| \`int saturatedAdd(int a, int b)\` | при переповненні «прилипає» до \`Integer.MAX_VALUE\`/\`MIN_VALUE\`; без \`addExact\` — обчисліть у \`long\` |
| \`byte toByteExact(int v)\` | не вміщується в \`byte\` → \`ArithmeticException("out of byte range: 200")\` |
| \`int unsignedByte(byte b)\` | значення байта як беззнакове (0..255) |
| \`long factorialExact(int n)\` | через \`multiplyExact\`; переповнення → \`ArithmeticException\` |
| \`BigInteger factorial(int n)\` | без обмежень розміру |

**Дробові числа і гроші**

| Метод | Вимоги |
| --- | --- |
| \`double average(int... values)\` | суму рахуйте в \`long\`; порожній список → \`Double.NaN\` |
| \`BigDecimal[] splitBill(BigDecimal total, int people)\` | частки до копійок; сума часток **точно** дорівнює \`total\`; «зайві» копійки — першим учасникам |

**Розбір і порівняння**

| Метод | Вимоги |
| --- | --- |
| \`int parseOrDefault(String s, int def)\` | \`Integer.parseInt(s.strip())\`; \`null\` або некоректний рядок → \`def\` |
| \`int parseBinary(String bits)\` / \`String toBinary(int v)\` | \`Integer.parseInt(s, 2)\` / \`Integer.toBinaryString\` |
| \`boolean sameValue(Integer a, Integer b)\` | порівняння значень, безпечне для \`null\` (обидва \`null\` → \`true\`) |
| \`int countLetters(String s)\` | кількість **кодових точок**-літер (\`codePoints()\` + \`Character.isLetter\`) |

📖 **Матеріал:** [Примітивні типи → Переповнення](#03-primitive-types/sec-1-h2) · [Примітивні типи → Перетворення числових типів](#03-primitive-types/sec-1) · [Примітивні типи → Тип char і Unicode](#03-primitive-types/sec-4) · [Примітивні типи → Перетворення рядків і чисел](#03-primitive-types/sec-5)

### Перевірка

Розкоментуйте блок \`STAGE 1\` у \`TextKitChecks\` і запустіть \`main\`: кожен рядок друкує \`OK\`, \`FAIL\` (з очікуваним і фактичним значенням) або \`TODO\`.

### PitfallsTest: числа

Створіть \`PitfallsTest\` з методом \`@Test void numbers()\`. Для кожного виразу — \`assertEquals(<очікуване>, <вираз>)\`:

\`\`\`java
(byte) 200            (int) 3.99e10         (int) -0.9            (char) 65            (int) 'я'
Math.round(-2.5)      Math.round(2.5)       -7 / 2                Math.floorDiv(-7, 2)
-7 % 3                Math.floorMod(-7, 3)  0.1 + 0.2 == 0.3      1.0 / 0              0.0 / 0
Double.NaN == Double.NaN                    Double.compare(0.0, -0.0)
new BigDecimal("2.50").equals(new BigDecimal("2.5"))
\`\`\`

Додайте ще два:

* \`assertThrows(NullPointerException.class, ...)\` — автоматичне розпакування \`Integer n = null; int m = n;\`.
* \`assertNotEquals(new BigDecimal("0.1"), new BigDecimal(0.1))\`.

📖 **Матеріал:** [Примітивні типи → Числові підвищення в виразах](#03-primitive-types/sec-1-h3) · [Примітивні типи → Особливі значення дробових типів](#03-primitive-types/sec-1-h4) · [Примітивні типи → Автоупакування](#03-primitive-types/sec-6)
`
    },
    {
      title: "Етап 2: Рядки",
      content: `
### Strings

Клас \`pl.mini.textkit.text.Strings\`.

| Метод | Вимоги |
| --- | --- |
| \`boolean isPalindrome(String s)\` | ігнорує регістр і все, крім літер і цифр; \`StringBuilder.reverse\` |
| \`String capitalizeWords(String s)\` | прибирає зайві пробіли; кожне слово — з великої літери, решта — малі |
| \`String compress(String s)\` | RLE: \`"aaabccdddd"\` → \`"a3bc2d4"\`; цифри у вхідному рядку → \`IllegalArgumentException\` |
| \`String decompress(String s)\` | зворотне до \`compress\`; лічильник може бути багатоцифровим |
| \`String caesar(String s, int shift)\` | зсув латинських літер зі збереженням регістру; решта без змін; будь-який \`shift\` через \`Math.floorMod\` |
| \`int countOccurrences(String text, String word)\` | з перекриттям, через \`indexOf(word, from)\` |
| \`String escapeJson(String s)\` | \`"\` → \`\\"\`, \`\\\` → \`\\\\\`, перенос рядка → \`\\n\`, табуляція → \`\\t\` |
| \`String table(String[] headers, String[][] rows)\` | ширина стовпця — максимальна довжина значення; без пробілів у кінці рядків (\`stripTrailing\`) |
| \`String receipt(String customer, String[] names, double[] prices)\` | **текстовий блок** + \`String.format(Locale.ROOT, ...)\` |

📖 **Матеріал:** [Рядки → Основні методи](#03-strings/sec-4) · [Рядки → Змінювані рядки: StringBuilder](#03-strings/sec-3) · [Рядки → Форматування рядків](#03-strings/sec-7)

### Перевірка

Розкоментуйте блок \`STAGE 2\` у \`TextKitChecks\` і запустіть \`main\`: кожен рядок друкує \`OK\`, \`FAIL\` (з очікуваним і фактичним значенням) або \`TODO\`.

\`table(new String[]{"Name", "Qty"}, new String[][]{{"Milk", "2"}, {"Bread", "10"}})\`:

\`\`\`text
Name  | Qty
------+----
Milk  | 2
Bread | 10
\`\`\`

\`receipt("Ann", new String[]{"Milk", "Bread"}, new double[]{3.5, 12})\` — товари й підсумок у форматі \`%-10s%7.2f\`:

\`\`\`text
=== RECEIPT ===
Customer: Ann
Milk         3.50
Bread       12.00
Total:      15.50
\`\`\`

### PitfallsTest: рядки

**\`@Test void stringPool()\`** — для кожної пари \`assertSame\` або \`assertNotSame\`:

\`\`\`java
String a = "java";
String b = "ja" + "va";
String part = "ja";
String c = part + "va";
String d = new String("java");
final String fpart = "ja";
String e = fpart + "va";
// пари: (a, b), (a, c), (a, d), (a, c.intern()), (a, e)
\`\`\`

**\`@Test void stringMethods()\`** — \`assertEquals\` для кожного виразу:

\`\`\`java
"1.2.3".split(".").length          "a,b,,".split(",").length         "a,b,,".split(",", -1).length
"a.b".replace(".", "!")            "a.b".replaceAll(".", "!")
" x ".trim().length()              " x ".strip().length()
"apple".compareTo("banana") < 0    "Ab".equalsIgnoreCase("aB")       " ".isEmpty()       " ".isBlank()
\`\`\`

📖 **Матеріал:** [Рядки → Порівняння рядків і String Pool](#03-strings/sec-1) · [Рядки → Екранування символів](#03-strings/sec-5)

### Вимір у TextKitDemo

Склейте 100 000 рядків \`"x"\` двома способами — \`s += "x"\` і \`StringBuilder\` — і надрукуйте:

\`\`\`text
concat +=: 1234 ms, StringBuilder: 2 ms
\`\`\`

📖 **Матеріал:** [Рядки → Змінювані рядки: StringBuilder](#03-strings/sec-3)
`
    },
    {
      title: "Етап 3: Масиви і клас Object",
      content: `
### ArrayTools

| Метод | Вимоги |
| --- | --- |
| \`int[][] pascal(int n)\` | «рваний» масив: рядок \`i\` має довжину \`i + 1\` |
| \`int[][] rotateRight(int[][] m)\` | поворот на 90° за годинниковою стрілкою; рваний або порожній масив → \`IllegalArgumentException\` |
| \`int[] topK(int[] a, int k)\` | k найбільших за спаданням; **не змінює** вхідний масив (\`copyOf\`, \`sort\`, \`copyOfRange\`) |
| \`boolean containsSorted(int[] sorted, int key)\` | \`Arrays.binarySearch\` |
| \`int insertionPoint(int[] sorted, int key)\` | індекс, куди треба вставити \`key\`, щоб масив лишився відсортованим; з результату \`binarySearch\` |
| \`int max(int first, int... rest)\` | хоча б один аргумент гарантовано на етапі компіляції |
| \`void fillAll(Object[] target, Object value)\` | \`Arrays.fill\` |

📖 **Матеріал:** [Масиви → Клас Arrays](#03-arrays/sec-1) · [Масиви → Багатовимірні масиви](#03-arrays/sec-3) · [Масиви → Змінна кількість аргументів (varargs)](#03-arrays/sec-4)

### Перевірка

Розкоментуйте блок \`STAGE 3\` у \`TextKitChecks\` і запустіть \`main\`: кожен рядок друкує \`OK\`, \`FAIL\` (з очікуваним і фактичним значенням) або \`TODO\`.

### Point

\`final class Point\` з полями \`final int x, y\` — **не** record, усе пишемо вручну:

* \`toString()\` → \`(1, 2)\`;
* \`equals\` через \`getClass()\`;
* \`hashCode\` через \`Objects.hash\`, узгоджений з \`equals\`.

📖 **Матеріал:** [Клас Object → equals і hashCode](#03-object/sec-4) · [Клас Object → toString](#03-object/sec-3)

### Polygon

\`class Polygon implements Cloneable\`:

* зберігає \`Point[] vertices\`, має \`void move(int index, Point p)\`;
* \`clone()\` повертає \`Polygon\` (коваріантний тип), не кидає checked-винятку;
* \`clone()\` копіює **масив**: після \`copy.move(0, ...)\` оригінал не змінюється. \`Point\` незмінний, тож самі точки копіювати не треба.

📖 **Матеріал:** [Клас Object → clone](#03-object/sec-6) · [Масиви примітивів і масиви посилань](#03-arrays/sec-0-h0)

### PitfallsTest: масиви

**\`@Test void arrays()\`**:

| Що перевірити | Як |
| --- | --- |
| \`int[].class.getName()\`, \`String[].class.getName()\` | \`assertEquals\` |
| \`Arrays.equals(a, b)\` і \`a.equals(b)\` для двох однакових \`int[]\` | \`assertTrue\` / \`assertFalse\` |
| \`Arrays.asList(arr).add(1)\` | \`assertThrows(UnsupportedOperationException.class, ...)\` |
| \`Arrays.binarySearch(new int[]{1, 3, 5, 7}, 4)\` | \`assertEquals\` |
| \`copy.move(0, ...)\` після \`clone()\` | вершина оригіналу не змінилась |

📖 **Матеріал:** [Масиви → Коваріантність масивів](#03-arrays/sec-2) · [Масиви → Клас Arrays](#03-arrays/sec-1)
`
    },
    {
      title: "Етап 4: Інструкції, змінні, параметри й пакети",
      content: `
### Describer: describe — switch зі зразками

\`String describe(Object o)\` — **switch-вираз зі зразками**:

| Вхід | Результат |
| --- | --- |
| \`null\` | \`"null"\` |
| від'ємний \`Integer\` (guard \`when\`) | \`"negative int -5"\` |
| інший \`Integer\` | \`"int 7"\` |
| порожній або пробільний \`String\` | \`"blank string"\` |
| інший \`String\` | \`"string of length 5"\` |
| \`int[]\` | \`"int array of 3"\` |
| \`Point p\` | \`"point (1, 2)"\` |
| решта | \`"other: " + назва класу\` |

📖 **Матеріал:** [Інструкції → Зіставлення зі зразком у switch (Java 21)](#03-statements/sec-4)

### Describer: daysIn — стрілки й yield

\`int daysIn(String month, int year)\`:

* switch-вираз зі стрілками і кількома мітками: \`case "APR", "JUN", "SEP", "NOV" -> 30;\`;
* для лютого — блок з \`yield\` і перевіркою високосного року;
* регістр не важливий; невідомий місяць → \`IllegalArgumentException\`.

📖 **Матеріал:** [Інструкції → Вираз switch](#03-statements/sec-3) · [Інструкції → Стрілкові гілки](#03-statements/sec-2-h1)

### Describer: perks — класичний switch

\`String perks(int level)\` — **класичний** switch з навмисним fall-through:

| level | Результат |
| --- | --- |
| 3 | \`"gold silver bronze"\` |
| 2 | \`"silver bronze"\` |
| 1 | \`"bronze"\` |
| інше | виняток |

📖 **Матеріал:** [Інструкції → Класичний switch: fall-through](#03-statements/sec-2-h0)

### Describer: мітки

* \`record Cell(int row, int col)\` і \`Cell find(int[][] m, int target)\` — пошук з \`break outer;\`; не знайдено → \`null\`.
* \`int rowsWithoutNegatives(int[][] m)\` — з \`continue outer;\`.

📖 **Матеріал:** [Інструкції → Мітки, break і continue](#03-statements/sec-1)

### Params

| Метод | Що робить |
| --- | --- |
| \`MinMax minMax(int first, int... rest)\` | повертає кілька значень через \`record MinMax(int min, int max)\` |
| \`void swap(int a, int b)\` | міняє місцями параметри |
| \`void swap(int[] arr, int i, int j)\` | міняє місцями елементи масиву |
| \`void reset(StringBuilder sb)\` | \`sb = new StringBuilder()\` |
| \`void clear(StringBuilder sb)\` | \`sb.setLength(0)\` |
| \`greet(String name)\` | значення за замовчуванням через перевантаження: \`greet(name, "Hello")\` |

📖 **Матеріал:** [Параметри методів → Лише за значенням](#03-parameters/sec-0) · [Параметри методів → Як повернути кілька значень](#03-parameters/sec-1) · [Параметри методів → Змінна кількість аргументів (varargs)](#03-parameters/sec-3)

### PitfallsTest: параметри і перевантаження

**\`@Test void passByValue()\`** — після кожного виклику перевірте дані того, хто викликає:

| Виклик | Що перевірити |
| --- | --- |
| \`swap(x, y)\` | \`x\` і \`y\` не змінились |
| \`swap(arr, 0, 1)\` | елементи помінялись |
| \`reset(sb)\` | вміст \`sb\` не змінився |
| \`clear(sb)\` | \`sb\` порожній |

**\`@Test void overloading()\`** — у тесті оголосіть вкладений клас з методами \`f(int)\`, \`f(long)\`, \`f(Integer)\`, \`f(Object)\`, \`f(int...)\`. Кожен повертає свою назву: \`"int"\`, \`"long"\`, … Перевірте \`assertEquals\`, який метод обирається для:

\`\`\`java
f(5)   f(5L)   f('a')   f((short) 1)   f(Integer.valueOf(5))   f("s")   f()
\`\`\`

\`f(null)\` не компілюється — залиште його закоментованим.

**\`@Test void defaults()\`** — клас з полями \`int\`, \`boolean\`, \`char\`, \`double\`, \`String\` без ініціалізації; перевірте їхні значення за замовчуванням.

📖 **Матеріал:** [Параметри методів → Перевантаження методів](#03-parameters/sec-4) · [Параметри методів → Лише за значенням](#03-parameters/sec-0)

### Змінні

* У \`TextKitDemo\` перепишіть щонайменше 5 оголошень через \`var\`.
* Додайте лямбду, що захоплює лічильник циклу. Прямо так вона не компілюється — виправте через effectively final копію.

📖 **Матеріал:** [Змінні → Виведення типу: var](#03-variables/sec-2) · [Змінні → final і effectively final](#03-variables/sec-3) · [Змінні → Область видимості](#03-variables/sec-5)

### Пакети

* Кожен пакет має \`package-info.java\` з Javadoc-описом.
* \`Strings.isAsciiLetter(char)\` — **package-private**: з \`TextKitDemo\` він недоступний.
* У \`TextKitDemo\` одночасно використайте \`java.util.List\` і \`java.awt.List\` — конфлікт імен розв'яжіть повним іменем класу.
* \`TextKitDemo.VERSION\` — \`public static final String\`; використайте його з іншого пакета через статичний імпорт.

Закомітьте, позначте тегом \`lab15\` і запуште.

📖 **Матеріал:** [Пакети та import → Інструкція import](#03-packages/sec-1) · [Пакети та import → Статичний імпорт](#03-packages/sec-2) · [Пакети та import → package-info.java](#03-packages/sec-4)
`
    }
  ]
};
