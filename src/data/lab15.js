export const lab15 = {
  id: "Lab15",
  title: "Лабораторна 15: Основи мови — бібліотека текстових і числових утиліт TextKit",
  description: "Примітивні типи, перетворення й переповнення, BigDecimal і BigInteger, char і Unicode, автоупакування; методи String, String Pool, StringBuilder, екранування, текстові блоки й форматування; масиви, клас Arrays, коваріантність і varargs; toString/equals/hashCode/clone; switch у всіх формах, мітки, var, final, передавання параметрів, перевантаження, пакети й статичний імпорт.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 03.1 «Система типів», 03.2 «Примітивні типи», 03.3 «Рядки», 03.4 «Масиви», 03.5 «Клас Object», 03.6 «Інструкції», 03.7 «Змінні», 03.8 «Параметри методів», 03.9 «Пакети та import» · **Час:** 3 год · **Бали:** 10

Ви напишете невелику бібліотеку утиліт **TextKit**: кожен метод — маленька задача на конкретну тему розділу «Основи мови». Частина етапів містить питання ❓ «передбачте результат»: спочатку запишіть відповідь у \`NOTES.md\`, **потім** перевірте запуском і поясніть розбіжності.

\`\`\`text
src/main/java/pl/mini/textkit/
├── TextKitDemo.java          ← main: викликає все й друкує результати
├── numbers/
│   ├── Numbers.java
│   └── package-info.java
├── text/
│   ├── Strings.java
│   └── package-info.java
├── arrays/
│   ├── ArrayTools.java
│   ├── Point.java
│   ├── Polygon.java
│   └── package-info.java
└── lang/
    ├── Describer.java
    ├── Params.java
    └── package-info.java
NOTES.md
\`\`\`

### Правила

* Класи-утиліти — \`final\` з приватним конструктором і лише \`static\`-методами.
* Без Stream API (крім \`String.codePoints()\`/\`chars()\` на етапі 1) і без сторонніх бібліотек.
* Кожен метод перевірте в \`TextKitDemo\` на прикладах із таблиць «Перевірка». Бажано — ще й JUnit-тестами (не оцінюється).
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
      title: "Етап 1: Числа, перетворення і Unicode (2 б.)",
      content: `
Клас \`pl.mini.textkit.numbers.Numbers\`. Використайте \`import static java.lang.Math.*;\` — і поясніть у \`package-info.java\`, чому статичний імпорт тут доречний, а \`import static\` усього підряд у великих класах — ні.

| Метод | Вимоги |
| --- | --- |
| \`int saturatedAdd(int a, int b)\` | сума, яка при переповненні «прилипає» до \`Integer.MAX_VALUE\`/\`MIN_VALUE\`. Без \`addExact\`: обчисліть у \`long\` і порівняйте |
| \`byte toByteExact(int v)\` | \`ArithmeticException("out of byte range: 200")\`, якщо значення не вміщується в \`byte\` |
| \`int unsignedByte(byte b)\` | значення байта як беззнакове (0..255) |
| \`double average(int... values)\` | середнє; для порожнього списку — \`Double.NaN\`. Суму рахуйте в \`long\` |
| \`long factorialExact(int n)\` | через \`multiplyExact\`; при переповненні — \`ArithmeticException\` |
| \`BigInteger factorial(int n)\` | без обмежень розміру |
| \`BigDecimal[] splitBill(BigDecimal total, int people)\` | частки з точністю до копійок, сума часток **точно** дорівнює \`total\`, «зайві» копійки отримують перші учасники |
| \`int parseOrDefault(String s, int def)\` | \`Integer.parseInt(s.strip())\`; для \`null\` або некоректного рядка — \`def\` |
| \`int parseBinary(String bits)\` і \`String toBinary(int v)\` | через \`Integer.parseInt(s, 2)\` і \`Integer.toBinaryString\` |
| \`boolean sameValue(Integer a, Integer b)\` | порівняння значень, безпечне для \`null\` (обидва \`null\` → \`true\`) |
| \`int countLetters(String s)\` | кількість **кодових точок**-літер (\`codePoints()\` + \`Character.isLetter\`) |

### Перевірка

| Виклик | Результат |
| --- | --- |
| \`saturatedAdd(Integer.MAX_VALUE, 1)\` | \`2147483647\` |
| \`saturatedAdd(-2_000_000_000, -2_000_000_000)\` | \`-2147483648\` |
| \`unsignedByte((byte) -1)\` | \`255\` |
| \`average(1, 2)\` / \`average()\` | \`1.5\` / \`NaN\` |
| \`factorialExact(20)\` / \`factorialExact(21)\` | \`2432902008176640000\` / \`ArithmeticException\` |
| \`factorial(25)\` | \`15511210043330985984000000\` |
| \`splitBill(new BigDecimal("100.00"), 3)\` | \`[33.34, 33.33, 33.33]\` |
| \`parseOrDefault(" 42 ", 0)\` / \`("4x", -1)\` / \`(null, 7)\` | \`42\` / \`-1\` / \`7\` |
| \`parseBinary("1011")\` / \`toBinary(11)\` | \`11\` / \`"1011"\` |
| \`sameValue(128, 128)\` | \`true\` (а \`==\` дало б \`false\`) |
| \`countLetters("Їжак 🦔!")\` | \`4\` |

❓ Передбачте і перевірте (запишіть у \`NOTES.md\` результат і пояснення):

\`\`\`java
(byte) 200;   (int) 3.99e10;   (int) -0.9;   (char) 65;   (int) 'я';
Math.round(-2.5);   Math.round(2.5);   -7 / 2;   Math.floorDiv(-7, 2);   -7 % 3;   Math.floorMod(-7, 3);
0.1 + 0.2 == 0.3;   1.0 / 0;   0.0 / 0;   Double.NaN == Double.NaN;   Double.compare(0.0, -0.0);
new BigDecimal(0.1);   new BigDecimal("2.50").equals(new BigDecimal("2.5"));
Integer n = null; int m = n;    // що станеться і чому?
\`\`\`
`
    },
    {
      title: "Етап 2: Рядки (3 б.)",
      content: `
Клас \`pl.mini.textkit.text.Strings\`.

| Метод | Вимоги |
| --- | --- |
| \`boolean isPalindrome(String s)\` | ігнорує регістр і все, крім літер і цифр; \`StringBuilder.reverse\` |
| \`String capitalizeWords(String s)\` | зайві пробіли прибираються, кожне слово — з великої літери, решта — малі |
| \`String compress(String s)\` / \`String decompress(String s)\` | RLE: \`"aaabccdddd"\` ↔ \`"a3bc2d4"\`; лічильник може бути багатоцифровим; цифри у вхідному рядку \`compress\` → \`IllegalArgumentException\` |
| \`String caesar(String s, int shift)\` | зсув латинських літер зі збереженням регістру; решта символів без змін; будь-який \`shift\` (від'ємний, > 26) через \`Math.floorMod\` |
| \`int countOccurrences(String text, String word)\` | з перекриттям, через \`indexOf(word, from)\` |
| \`String escapeJson(String s)\` | екранує \`"\`, \`\\\`, перенос рядка, табуляцію як \`\\"\`, \`\\\\\`, \`\\n\`, \`\\t\` |
| \`String table(String[] headers, String[][] rows)\` | текстова таблиця; ширина стовпця — максимальна довжина значення; без пробілів у кінці рядків (\`stripTrailing\`) |
| \`String receipt(String customer, String[] names, double[] prices)\` | чек за шаблоном — **текстовим блоком** з \`String.format(Locale.ROOT, ...)\` |

### Перевірка

| Виклик | Результат |
| --- | --- |
| \`isPalindrome("А роза упала на лапу Азора")\` | \`true\` |
| \`capitalizeWords("  hello   wORLD of java ")\` | \`"Hello World Of Java"\` |
| \`decompress("x12")\` | дванадцять \`x\` |
| \`caesar("Hello, World!", 3)\` / \`(…, 29)\` / \`(…, -3)\` після шифрування | \`"Khoor, Zruog!"\` / те саме / початковий текст |
| \`countOccurrences("aaaa", "aa")\` | \`3\` |

\`table(new String[]{"Name", "Qty"}, new String[][]{{"Milk", "2"}, {"Bread", "10"}})\`:

\`\`\`text
Name  | Qty
------+----
Milk  | 2
Bread | 10
\`\`\`

\`receipt("Ann", new String[]{"Milk", "Bread"}, new double[]{3.5, 12})\` — рядки товарів і підсумку у форматі \`%-10s%7.2f\`:

\`\`\`text
=== RECEIPT ===
Customer: Ann
Milk         3.50
Bread       12.00
Total:      15.50
\`\`\`

❓ String Pool. Передбачте результати \`==\` і поясніть кожен:

\`\`\`java
String a = "java";
String b = "ja" + "va";
String part = "ja";
String c = part + "va";
String d = new String("java");
final String fpart = "ja";
String e = fpart + "va";
// a == b, a == c, a == d, a == c.intern(), a == e, a.equals(d)
\`\`\`

❓ Пастки методів String. Передбачте і поясніть:

\`\`\`java
"1.2.3".split(".").length;          "a,b,,".split(",").length;          "a,b,,".split(",", -1).length;
"a.b".replace(".", "!");            "a.b".replaceAll(".", "!");
" x ".trim().length();    " x ".strip().length();
"apple".compareTo("banana") < 0;    "Ab".equalsIgnoreCase("aB");   " ".isEmpty();   " ".isBlank();
\`\`\`

❓ Виміряйте час склеювання 100 000 рядків \`"x"\` через \`s += "x"\` і через \`StringBuilder\`. Поясніть різницю, згадавши незмінність \`String\`.
`
    },
    {
      title: "Етап 3: Масиви і клас Object (2 б.)",
      content: `
### ArrayTools

| Метод | Вимоги |
| --- | --- |
| \`int[][] pascal(int n)\` | «рваний» масив: рядок \`i\` має довжину \`i + 1\` |
| \`int[][] rotateRight(int[][] m)\` | поворот на 90° за годинниковою стрілкою; рваний або порожній масив → \`IllegalArgumentException\` |
| \`int[] topK(int[] a, int k)\` | k найбільших за спаданням; **не змінює** вхідний масив (\`copyOf\`, \`sort\`, \`copyOfRange\`) |
| \`boolean containsSorted(int[] sorted, int key)\` | \`Arrays.binarySearch\` |
| \`int max(int first, int... rest)\` | хоча б один аргумент гарантовано на етапі компіляції |
| \`void fillAll(Object[] target, Object value)\` | \`Arrays.fill\`; продемонструйте в \`TextKitDemo\` \`ArrayStoreException\` для \`fillAll(new String[2], 42)\` і поясніть, чому з \`List<Object>\` така помилка неможлива на етапі виконання |

Перевірка: \`Arrays.deepToString(pascal(5))\` → \`[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]\`; \`rotateRight({{1,2,3},{4,5,6}})\` → \`[[4, 1], [5, 2], [6, 3]]\`; \`topK({5,1,9,3,7}, 3)\` → \`[9, 7, 5]\`.

### Point і Polygon

* \`final class Point\` з полями \`final int x, y\` (**не** record — усе пишемо вручну): \`toString()\` → \`(1, 2)\`, \`equals\` через \`getClass()\`, \`hashCode\` через \`Objects.hash\`, узгоджений з \`equals\`.
* \`class Polygon implements Cloneable\` зберігає \`Point[] vertices\` і має \`void move(int index, Point p)\`. \`clone()\` повертає \`Polygon\` (коваріантний тип повернення), не кидає checked-винятку і копіює **масив** — інакше копія і оригінал ділитимуть вершини.

❓ Поясніть:

* Чому \`Point\` можна не клонувати глибоко, а масив — треба?
* Що надрукують \`int[].class.getName()\` і \`String[].class.getName()\`? Чим \`p.getClass()\` відрізняється від \`Point.class\`?
* Чим \`Arrays.equals(a, b)\` відрізняється від \`a.equals(b)\` для масивів? А \`Arrays.asList(arr).add(1)\`?
* Що повертає \`Arrays.binarySearch(new int[]{1, 3, 5, 7}, 4)\` і як з цього отримати точку вставки?
`
    },
    {
      title: "Етап 4: Інструкції, змінні, параметри й пакети (3 б.)",
      content: `
### Describer — усі форми switch

* \`String describe(Object o)\` — **switch-вираз зі зразками**: \`null\` → \`"null"\`; від'ємний \`Integer\` (guard \`when\`) → \`"negative int -5"\`; інший \`Integer\` → \`"int 7"\`; порожній/пробільний \`String\` → \`"blank string"\`; інший \`String\` → \`"string of length 5"\`; \`int[]\` → \`"int array of 3"\`; \`Point p\` → \`"point (1, 2)"\`; решта → \`"other: " + назва класу\`. ❓ Переставте гілки \`Integer n\` і \`Integer n when n < 0\` — що скаже компілятор?
* \`int daysIn(String month, int year)\` — switch-вираз зі стрілками і кількома мітками (\`case "APR", "JUN", "SEP", "NOV" -> 30;\`), для лютого — блок з \`yield\` і перевіркою високосного року; регістр не важливий; невідомий місяць → \`IllegalArgumentException\`.
* \`String perks(int level)\` — **класичний** switch з навмисним fall-through: рівень 3 отримує \`"gold silver bronze"\`, 2 — \`"silver bronze"\`, 1 — \`"bronze"\`, інше → виняток.
* \`record Cell(int row, int col)\` і \`Cell find(int[][] m, int target)\` — пошук з **міткою** і \`break outer;\` (повертає \`null\`, якщо не знайдено); \`int rowsWithoutNegatives(int[][] m)\` — з \`continue outer;\`.

### Params — передавання параметрів і перевантаження

* \`record MinMax(int min, int max)\` і \`MinMax minMax(int first, int... rest)\` — повернення кількох значень.
* \`void swap(int a, int b)\`, \`void swap(int[] arr, int i, int j)\`, \`void reset(StringBuilder sb)\` (робить \`sb = new StringBuilder()\`), \`void clear(StringBuilder sb)\` (робить \`sb.setLength(0)\`). ❓ Які з них змінюють дані того, хто викликає, і чому Java завжди передає параметри за значенням?
* Значення за замовчуванням через перевантаження: \`greet(String name)\` → \`greet(name, "Hello")\`.
* ❓ Перевантаження. Для методів \`f(int)\`, \`f(long)\`, \`f(Integer)\`, \`f(Object)\`, \`f(int...)\` передбачте, що оберуть виклики \`f(5)\`, \`f(5L)\`, \`f('a')\`, \`f((short) 1)\`, \`f(Integer.valueOf(5))\`, \`f("s")\`, \`f()\`, \`f(null)\`. Один із них не компілюється — поясніть чому.

### Змінні

❓ У \`NOTES.md\`:

* Перепишіть 5 оголошень з \`TextKitDemo\` через \`var\` і назвіть щонайменше 4 місця, де \`var\` використати **не можна**.
* Наведіть приклад лямбди, яка не компілюється через зміну захопленої змінної, і виправте його (effectively final).
* Чому локальну змінну треба ініціалізувати до використання, а поле — ні? Яке значення за замовчуванням у полів \`int\`, \`boolean\`, \`char\`, \`double\`, \`String\`?

### Пакети

* Кожен пакет має \`package-info.java\` з Javadoc-описом.
* Допоміжний метод \`Strings.isAsciiLetter(char)\` — **package-private**; переконайтеся, що з \`TextKitDemo\` він недоступний.
* У \`TextKitDemo\` одночасно використайте \`java.util.List\` і \`java.awt.List\` — розв'яжіть конфлікт імен повним іменем класу.
* Константу \`TextKitDemo.VERSION\` оголосіть як \`public static final String\` і використайте з іншого пакета через статичний імпорт.

Закомітьте, позначте тегом \`lab15\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Чому new BigDecimal(0.1) дає 0.1000000000000000055511151231257827021181583404541015625?",
      options: [
        "Це помилка BigDecimal",
        "Конструктор отримує вже неточне двійкове значення double і зберігає його точно; для точних сум треба new BigDecimal(\"0.1\") або BigDecimal.valueOf(0.1)",
        "BigDecimal завжди зберігає 55 знаків",
        "Через Locale"
      ],
      answer: 1,
      explanation: "0.1 не має точного двійкового представлення; BigDecimal(double) чесно відтворює те, що зберігає double."
    },
    {
      question: "String part = \"ja\"; String c = part + \"va\"; Чому \"java\" == c дає false, а \"java\" == (\"ja\" + \"va\") — true?",
      options: [
        "Через різне кодування",
        "\"ja\" + \"va\" — константний вираз, обчислений компілятором і інтернований у пулі; part + \"va\" обчислюється під час виконання і створює новий об'єкт",
        "Оператор + завжди створює новий об'єкт",
        "Це залежить від JVM і непередбачувано"
      ],
      answer: 1,
      explanation: "Константні вирази з літералів і final-змінних обчислюються під час компіляції; рядки порівнюють через equals, а не ==."
    },
    {
      question: "Є методи f(Integer), f(Object) і f(int...). Що відбудеться при виклику f(null)?",
      options: [
        "Буде обрано f(Object)",
        "Буде обрано f(Integer)",
        "Помилка компіляції: f(Integer) і f(int[]) однаково специфічні, виклик неоднозначний",
        "NullPointerException під час виконання"
      ],
      answer: 2,
      explanation: "null підходить і до Integer, і до int[]; жоден із них не є підтипом іншого, тож компілятор не може обрати найспецифічніший метод."
    }
  ]
};
