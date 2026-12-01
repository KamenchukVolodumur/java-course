export const lab17 = {
  id: "Lab17",
  title: "Лабораторна 17: Можливості мови — калькулятор виразів зі змінними",
  description: "Дерево виразу на sealed-records із компактними конструкторами й withers, обчислення і спрощення через зіставлення зі зразком (record patterns, when, вичерпність, домінування); власні checked- і unchecked-винятки з ланцюжками причин, Optional замість null; функціональні інтерфейси, композиція й посилання на методи; події зі слухачами й PropertyChangeSupport; AutoCloseable, try-with-resources, suppressed-винятки і Cleaner; форматування чисел і дат з урахуванням локалі, Formattable; документація Javadoc.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 05.1 «Функціональні інтерфейси й лямбди», 05.2 «Події», 05.3 «Керування ресурсами», 05.4 «Javadoc», 05.5 «Форматування», 05.6 «null і Optional», 05.7 «Records», 05.8 «Винятки», 05.9 «Зіставлення зі зразком» · **Час:** 3 год · **Бали:** 10

Ви напишете калькулятор, який розбирає рядок на зразок \`2 * (x + 3) - sqrt(16)\`, будує дерево виразу, спрощує й обчислює його, повідомляє слухачів про результати, веде журнал і форматує числа для різних локалей.

\`\`\`text
src/main/java/pl/mini/calc/
├── CalcDemo.java
├── expr/      Expr (sealed), Num, Var, Neg, Bin, Call, Op, Printer, Simplifier
├── eval/      Env, Evaluator, Functions, EvalException
├── parse/     Lexer, Parser, ParseException
├── events/    EvaluationEvent, EvaluationListener, Calculator
├── io/        HistoryLog
├── format/    ResultFormatter
└── package-info.java (у кожному пакеті)
\`\`\`

### Правила

* JDK **21+**. Без сторонніх бібліотек.
* \`null\` не повертає жоден публічний метод: відсутність значення — \`Optional\`, помилка — виняток.
* Кожен публічний тип і метод має Javadoc (етап 4).
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
sealed interface Expr permits Num, Var, Neg, Bin, Call { }
record Num(double value) implements Expr {
    Num { if (!Double.isFinite(value)) throw new IllegalArgumentException("not finite: " + value); }
}
record Bin(Op op, Expr left, Expr right) implements Expr {
    Bin withLeft(Expr l) { return new Bin(op, l, right); }        // wither
}

static double eval(Expr e, Env env) {
    return switch (e) {                                            // вичерпно без default
        case Num(var v) -> v;
        case Var(var name) -> env.lookup(name).orElseThrow(() -> new EvalException("unknown variable: " + name));
        case Neg(var inner) -> -eval(inner, env);
        case Bin(Op op, var l, var r) -> op.apply(eval(l, env), eval(r, env));
        case Call(var fn, var arg) -> Functions.get(fn).applyAsDouble(eval(arg, env));
    };
}
\`\`\`

\`\`\`java
try (var log = new HistoryLog(path); var calc = new Calculator()) {   // закриваються у зворотному порядку
    ...
} catch (ParseException | EvalException ex) { ... }                    // multi-catch
\`\`\`
`
    },
    {
      title: "Етап 1: Records і зіставлення зі зразком (3 б.)",
      content: `
### Дерево виразу

* \`enum Op { ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3) }\` з символом, пріоритетом і методом \`double apply(double a, double b)\`. Ділення на нуль → \`EvalException("division by zero")\`.
* Records \`Num\`, \`Var\` (ім'я — непорожній ідентифікатор, перевірка в компактному конструкторі), \`Neg\`, \`Bin\`, \`Call(String function, Expr argument)\`. Усі поля — non-null (\`Objects.requireNonNull\`).
* Додатковий конструктор \`Num(int value)\` і статична фабрика \`Expr.parse(String)\` (делегує парсеру з етапу 2).

### Printer

\`String print(Expr e)\` друкує вираз з **мінімальною** кількістю дужок з урахуванням пріоритету й асоціативності: \`Bin(MUL, Bin(ADD, x, 3), 2)\` → \`(x + 3) * 2\`; \`Bin(SUB, a, Bin(SUB, b, c))\` → \`a - (b - c)\`; \`Bin(ADD, a, Bin(ADD, b, c))\` → \`a + b + c\`.

### Simplifier

\`Expr simplify(Expr e)\` — рекурсивно, через \`switch\` з **вкладеними** record patterns і \`when\`:

| Правило | Приклад |
| --- | --- |
| обчислення констант | \`2 + 3\` → \`5\` |
| \`x * 1\`, \`1 * x\`, \`x + 0\`, \`0 + x\`, \`x - 0\`, \`x / 1\`, \`x ^ 1\` → \`x\` | \`y * 1 + 0\` → \`y\` |
| \`x * 0\`, \`0 * x\` → \`0\` | |
| \`x - x\` → \`0\` (для однакових \`Var\`) | |
| \`-(-x)\` → \`x\`, \`-(Num v)\` → \`Num(-v)\` | |

❓ У \`NOTES.md\`:

* Розташуйте гілку \`case Bin b -> ...\` **перед** \`case Bin(Op op, Num(var v), var r) when v == 0 -> ...\`. Що скаже компілятор (домінування)? А якщо перша гілка (\`case Bin b\`) матиме \`when\` — чи змінюється відповідь?
* Додайте до \`Expr\` новий record \`Abs\`, не змінюючи \`eval\`. Що станеться і чому це перевага \`sealed\` + вичерпного \`switch\` над ланцюжком \`instanceof\`?
* Поясніть, як \`case Num(var v)\` пов'язаний з accessor-методом \`value()\`. Чи викликається він?
* У методі \`Simplifier\` використайте **локальний record** \`record Pair(Expr l, Expr r) {}\` для одночасного зіставлення двох операндів: \`switch (new Pair(l, r)) { case Pair(Num(var a), Num(var b)) -> ...}\`.
`
    },
    {
      title: "Етап 2: Розбір, винятки й Optional (2 б.)",
      content: `
### Parser

Рекурсивний спуск: \`expr := term (('+'|'-') term)*\`, \`term := unary (('*'|'/') unary)*\`, \`unary := '-' unary | power\`, \`power := primary ('^' unary)?\`, \`primary := число | ідентифікатор | ідентифікатор '(' expr ')' | '(' expr ')'\`.

* \`ParseException extends Exception\` (**checked**) з полем \`position\` і повідомленням \`"expected ')' at position 10"\`. Методи парсера оголошують \`throws ParseException\`.
* \`EvalException extends RuntimeException\` (**unchecked**) з конструкторами \`(String)\` і \`(String, Throwable cause)\`.
* \`Functions.get(name)\` для невідомої функції кидає \`EvalException("unknown function: foo")\`, обгорнувши внутрішній \`NoSuchElementException\` як **причину** (\`cause\`). У \`CalcDemo\` надрукуйте ланцюжок причин через \`getCause()\`.
* ❓ Поясніть, чому \`ParseException\` — checked, а \`EvalException\` — unchecked. Наведіть аргумент «за» і «проти» для кожного рішення.

### Env і Optional

* \`Env\` зберігає змінні в \`Map<String, Double>\`; \`Optional<Double> lookup(String name)\`, \`OptionalDouble lookupDouble(String)\`, \`Env with(String name, double value)\` — **новий** незмінний \`Env\`.
* Ніде не використовуйте \`optional.get()\` без перевірки, \`Optional\` як поле чи параметр, і \`optional.isPresent() ? optional.get() : ...\` — замість цього \`orElse\`, \`orElseGet\`, \`orElseThrow\`, \`map\`, \`filter\`, \`ifPresentOrElse\`, \`or\`.
* \`double sumDefined(List<Double> values)\` — підсумовує, пропускаючи \`null\`-елементи (відсутні значення для примітивів); \`Objects.requireNonNullElse\` для значень за замовчуванням.
* ❓ Чому не варто писати \`Optional<List<Double>>\` і що повертати замість нього?

### Перевірка

| Вхід | Результат |
| --- | --- |
| \`2 * (x + 3) - sqrt(16)\` при \`x = 4\` | \`10.0\` |
| \`2 ^ 3 ^ 2\` | \`512.0\` (правоасоціативно) |
| \`-x ^ 2\` при \`x = 3\` | \`-9.0\` |
| \`2 * (3 + 4\` | \`ParseException\`: \`expected ')' at position 10\` |
| \`y + 1\` при порожньому \`Env\` | \`EvalException\`: \`unknown variable: y\` |
| \`1 / (x - x)\` при \`x = 1\` | \`EvalException\`: \`division by zero\` |
`
    },
    {
      title: "Етап 3: Функціональні інтерфейси й події (2 б.)",
      content: `
### Функції

* \`Functions\` — реєстр \`Map<String, DoubleUnaryOperator>\`: \`sqrt\`, \`abs\`, \`sin\`, \`cos\`, \`ln\` через **посилання на методи** (\`Math::sqrt\`, ...).
* \`register(String name, DoubleUnaryOperator f)\` і \`compose(String newName, String first, String second)\` — нова функція як \`first.andThen(second)\`. Перевірка: \`compose("sqrtabs", "abs", "sqrt")\` → \`sqrtabs(-16) = 4\`.
* Власний \`@FunctionalInterface interface DoubleTriOperator { double apply(double a, double b, double c); }\` для функції \`clamp(x, lo, hi)\`. ❓ Що станеться, якщо додати до інтерфейсу другий абстрактний метод?
* \`Supplier<Env> defaults\`, \`Predicate<Expr> isConstant\`, \`Function<Expr, String> printer\`, \`BiFunction<Expr, Env, Double> evaluator\` — використайте кожен хоча б раз у \`CalcDemo\`.
* ❓ Наведіть приклад лямбди, яка захоплює змінну циклу \`for (int i ...)\`, і поясніть помилку компіляції. Чим лямбда відрізняється від анонімного класу щодо \`this\`?

### Події

* \`record EvaluationEvent(String input, double result, Duration elapsed)\`.
* \`interface EvaluationListener { void onEvaluated(EvaluationEvent e); default void onError(String input, Exception ex) {} }\`.
* \`Calculator\` (видавець): \`AutoCloseable subscribe(EvaluationListener l)\` повертає дескриптор, \`close()\` якого відписує слухача. Слухачі зберігаються в \`CopyOnWriteArrayList\`. Виняток одного слухача **не** зупиняє розсилку іншим.
* Властивість \`precision\` (кількість знаків після коми) з \`PropertyChangeSupport\`: \`addPropertyChangeListener\`, подія \`"precision"\` зі старим і новим значенням.
* ❓ Що станеться з об'єктом-слухачем, якщо він підписався і ніколи не відписався, а видавець живе довше? Як дескриптор \`AutoCloseable\` допомагає цього уникнути?
`
    },
    {
      title: "Етап 4: Ресурси, форматування, Javadoc (3 б.)",
      content: `
### HistoryLog — AutoCloseable

* \`HistoryLog(Path file)\` відкриває \`BufferedWriter\` у режимі дозапису і пише рядки \`2025-03-01 12:00:05 | 2 + 2 = 4\` (\`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")\`, числа — \`Locale.ROOT\`).
* \`close()\` ідемпотентний (повторний виклик нічого не робить), а запис після закриття → \`IllegalStateException\`.
* **Cleaner** як страховка: якщо \`HistoryLog\` став недосяжним без \`close()\`, дія очищення друкує в stderr \`HistoryLog was not closed!\`. Дія не повинна посилатися на сам \`HistoryLog\` (інакше він ніколи не стане недосяжним) — винесіть стан у статичний вкладений клас.
* Suppressed: напишіть тестовий ресурс, у якого і тіло \`try\`, і \`close()\` кидають винятки. Покажіть, що основний виняток — з тіла, а виняток \`close()\` доступний через \`getSuppressed()\`. ❓ Як компілятор розгортає try-with-resources (схематично) і чому старий \`try/finally\` з \`close()\` у \`finally\` губить основний виняток?
* У \`finally\` (не try-with-resources) у \`CalcDemo\` надрукуйте загальний час роботи. ❓ Що буде, якщо \`finally\` містить \`return\`?

### ResultFormatter

* \`String format(double v, Locale locale)\` через \`NumberFormat.getInstance(locale)\` з поточним \`precision\`: для \`1234567.891\` — \`1,234,567.891\` (en-US), \`1.234.567,891\` (de-DE), \`1 234 567,891\` (uk-UA). ❓ Перевірте код символу-роздільника для uk-UA — це звичайний пробіл?
* \`String formatMachine(double v)\` — \`Locale.ROOT\`, без групування: для CSV/журналу.
* \`DecimalFormat("#,##0.00")\` зі зміненими \`DecimalFormatSymbols\` (роздільник груп \`'\`) → \`1'234'567.89\`; науковий формат \`0.###E0\` → \`1.235E6\`; відсотки через \`getPercentInstance\`.
* \`Num implements Formattable\`: \`String.format("%s", num)\` → \`3.5\`, \`String.format("%#s", num)\` (прапорець ALTERNATE) → \`Num[3.5]\`, ширина й вирівнювання (\`%-8s\`) поважаються.
* Дата і час: \`ofLocalizedDateTime(FormatStyle.MEDIUM)\` для uk-UA і en-US, власний шаблон \`"EEEE, d MMMM yyyy"\` з локаллю.

### Javadoc

* Задокументуйте всі публічні типи і методи: \`@param\`, \`@return\`, \`@throws\`, вбудовані \`{@code ...}\`, \`{@link Expr}\`, \`@see\`, приклад через \`{@snippet : ...}\`, спецсимволи \`&lt;\` і \`&amp;\`.
* У \`Printer\` і \`Simplifier\` перевизначені методи інтерфейсу використовують \`{@inheritDoc}\`.
* \`package-info.java\` для кожного пакета.
* Згенеруйте HTML: \`./mvnw javadoc:javadoc\` або \`javadoc -d docs -sourcepath src/main/java -subpackages pl.mini.calc\`. Збирання документації має проходити **без попереджень** (\`-Xdoclint:all\`).
* Бонус (JDK 23+): перепишіть документацію одного класу Markdown-коментарями \`///\`.

Закомітьте (без згенерованого \`docs/\`), позначте тегом \`lab17\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Чому switch за sealed interface Expr може обходитися без default?",
      options: [
        "default у switch-виразах заборонено",
        "Компілятор знає повний перелік дозволених підтипів і перевіряє, що всі вони покриті; додавання нового підтипу зламає компіляцію в усіх неповних switch",
        "Records не можуть мати default",
        "Через pattern matching усі гілки виконуються"
      ],
      answer: 1,
      explanation: "Вичерпність — головна вигода sealed-ієрархій: компілятор сам знаходить місця, які треба оновити."
    },
    {
      question: "Тіло try кидає IOException, і close() ресурсу теж кидає виняток. Що отримає catch у try-with-resources?",
      options: [
        "Виняток з close(), а основний загубиться",
        "Основний виняток з тіла try, а виняток з close() буде доданий до нього як suppressed",
        "Обидва як два окремі catch",
        "Нічого: винятки з close() ігноруються"
      ],
      answer: 1,
      explanation: "try-with-resources викликає addSuppressed, тож основна причина не губиться — на відміну від ручного close() у finally."
    },
    {
      question: "Яке використання Optional вважається антипатерном?",
      options: [
        "Повернення Optional<Double> з методу lookup",
        "env.lookup(n).orElseThrow(...)",
        "Поле класу або параметр методу типу Optional і виклик get() без перевірки",
        "map і filter над Optional"
      ],
      answer: 2,
      explanation: "Optional задуманий як тип повернення для «може не бути значення»; у полях і параметрах він лише ускладнює код."
    }
  ]
};
