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
├── expr/      Expr (sealed), Num, Var, Neg, Abs, Bin, Call, Op, Printer, Simplifier
├── eval/      Env, Evaluator, Functions, EvalException
├── parse/     Lexer, Parser, ParseException
├── events/    EvaluationEvent, EvaluationListener, Calculator
├── io/        HistoryLog
├── format/    ResultFormatter
└── package-info.java (у кожному пакеті)
\`\`\`

### Правила

* JDK **21+**. Без сторонніх бібліотек.
* \`null\` не повертає жоден публічний метод: відсутність значення — \`Optional\` або порожня колекція, помилка — виняток.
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
### 1.1. Дерево виразу

**Op**

\`enum Op { ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3) }\`:

* поля — символ і пріоритет;
* \`double apply(double a, double b)\`;
* ділення на нуль → \`EvalException("division by zero")\`.

**Records**

| Record | Вимоги |
| --- | --- |
| \`Num(double value)\` | лише скінченні числа; додатковий конструктор \`Num(int value)\` |
| \`Var(String name)\` | ім'я — непорожній ідентифікатор (перевірка в компактному конструкторі) |
| \`Neg(Expr inner)\` | |
| \`Bin(Op op, Expr left, Expr right)\` | |
| \`Call(String function, Expr argument)\` | |

Усі поля — non-null (\`Objects.requireNonNull\`). Статична фабрика \`Expr.parse(String)\` делегує парсеру з етапу 2.

### 1.2. Printer

\`String print(Expr e)\` друкує вираз з **мінімальною** кількістю дужок з урахуванням пріоритету й асоціативності:

| Дерево | Результат |
| --- | --- |
| \`Bin(MUL, Bin(ADD, x, 3), 2)\` | \`(x + 3) * 2\` |
| \`Bin(SUB, a, Bin(SUB, b, c))\` | \`a - (b - c)\` |
| \`Bin(ADD, a, Bin(ADD, b, c))\` | \`a + b + c\` |

### 1.3. Simplifier

\`Expr simplify(Expr e)\` — рекурсивно, через \`switch\` з **вкладеними** record patterns і \`when\`:

| Правило | Приклад |
| --- | --- |
| обчислення констант | \`2 + 3\` → \`5\` |
| \`x * 1\`, \`1 * x\`, \`x + 0\`, \`0 + x\`, \`x - 0\`, \`x / 1\`, \`x ^ 1\` → \`x\` | \`y * 1 + 0\` → \`y\` |
| \`x * 0\`, \`0 * x\` → \`0\` | |
| \`x - x\` → \`0\` (для однакових \`Var\`) | |
| \`-(-x)\` → \`x\`, \`-(Num v)\` → \`Num(-v)\` | |

Для одночасного зіставлення двох операндів використайте **локальний record**:

\`\`\`java
record Pair(Expr l, Expr r) {}
switch (new Pair(l, r)) {
    case Pair(Num(var a), Num(var b)) -> ...
    ...
}
\`\`\`

### 1.4. Новий вузол Abs

1. Додайте \`record Abs(Expr inner)\` до \`permits\` інтерфейсу \`Expr\`.
2. Скомпілюйте: компілятор сам покаже кожен \`switch\`, що перестав бути вичерпним.
3. Доповніть \`eval\`, \`Printer\` (\`|x - 3|\`) і \`Simplifier\` (\`|Num v|\` → \`Num(|v|)\`, \`||x||\` → \`|x|\`).
4. Парсер: \`abs(...)\` і далі розбирається як \`Call\`; \`Simplifier\` перетворює \`Call("abs", e)\` на \`Abs(e)\`.
`
    },
    {
      title: "Етап 2: Розбір, винятки й Optional (2 б.)",
      content: `
### 2.1. Parser — рекурсивний спуск

\`\`\`text
expr    := term (('+'|'-') term)*
term    := unary (('*'|'/') unary)*
unary   := '-' unary | power
power   := primary ('^' unary)?
primary := число | ідентифікатор | ідентифікатор '(' expr ')' | '(' expr ')'
\`\`\`

### 2.2. Винятки

| Клас | Тип | Вимоги |
| --- | --- | --- |
| \`ParseException extends Exception\` | **checked** | поле \`position\`; повідомлення \`"expected ')' at position 10"\`; методи парсера оголошують \`throws ParseException\` |
| \`EvalException extends RuntimeException\` | **unchecked** | конструктори \`(String)\` і \`(String, Throwable cause)\` |

\`Functions.get(name)\` для невідомої функції кидає \`EvalException("unknown function: foo")\`, обгорнувши внутрішній \`NoSuchElementException\` як **причину**. У \`CalcDemo\` надрукуйте ланцюжок причин через \`getCause()\`.

### 2.3. Env і Optional

| Метод | Вимоги |
| --- | --- |
| \`Optional<Double> lookup(String name)\` | змінні — у \`Map<String, Double>\` |
| \`OptionalDouble lookupDouble(String name)\` | |
| \`Env with(String name, double value)\` | **новий** незмінний \`Env\` |
| \`double sumDefined(List<Double> values)\` | пропускає \`null\`-елементи; \`Objects.requireNonNullElse\` |
| \`List<String> variables(Expr e)\` | імена змінних виразу в порядку появи; без змінних — **порожній список**, а не \`Optional\` |

Заборонено:

* \`optional.get()\` без перевірки;
* \`Optional\` як поле чи параметр;
* \`optional.isPresent() ? optional.get() : ...\`.

Замість цього — \`orElse\`, \`orElseGet\`, \`orElseThrow\`, \`map\`, \`filter\`, \`ifPresentOrElse\`, \`or\`.

### Перевірка

| Вхід | Результат |
| --- | --- |
| \`2 * (x + 3) - sqrt(16)\` при \`x = 4\` | \`10.0\` |
| \`2 ^ 3 ^ 2\` | \`512.0\` (правоасоціативно) |
| \`-x ^ 2\` при \`x = 3\` | \`-9.0\` |
| \`2 * (3 + 4\` | \`ParseException\`: \`expected ')' at position 10\` |
| \`y + 1\` при порожньому \`Env\` | \`EvalException\`: \`unknown variable: y\` |
| \`1 / (x - x)\` при \`x = 1\` | \`EvalException\`: \`division by zero\` |
| \`variables(x * y + x)\` | \`[x, y]\` |
`
    },
    {
      title: "Етап 3: Функціональні інтерфейси й події (2 б.)",
      content: `
### 3.1. Functions — реєстр функцій

\`Map<String, DoubleUnaryOperator>\` з \`sqrt\`, \`abs\`, \`sin\`, \`cos\`, \`ln\` через **посилання на методи** (\`Math::sqrt\`, ...).

| Метод | Вимоги |
| --- | --- |
| \`register(String name, DoubleUnaryOperator f)\` | |
| \`compose(String newName, String first, String second)\` | нова функція \`first.andThen(second)\`; \`compose("sqrtabs", "abs", "sqrt")\` → \`sqrtabs(-16) = 4\` |

Власний інтерфейс для функції \`clamp(x, lo, hi)\`:

\`\`\`java
@FunctionalInterface
interface DoubleTriOperator { double apply(double a, double b, double c); }
\`\`\`

### 3.2. Стандартні функціональні інтерфейси

Використайте кожен хоча б раз у \`CalcDemo\`:

| Інтерфейс | Для чого |
| --- | --- |
| \`Supplier<Env>\` | змінні за замовчуванням |
| \`Predicate<Expr>\` | \`isConstant\` |
| \`Function<Expr, String>\` | \`printer\` |
| \`BiFunction<Expr, Env, Double>\` | \`evaluator\` |

### 3.3. Події

\`\`\`java
record EvaluationEvent(String input, double result, Duration elapsed) { }

interface EvaluationListener {
    void onEvaluated(EvaluationEvent e);
    default void onError(String input, Exception ex) { }
}
\`\`\`

\`Calculator\` — видавець:

* \`AutoCloseable subscribe(EvaluationListener l)\` повертає дескриптор; його \`close()\` відписує слухача;
* \`int listenerCount()\`;
* слухачі — у \`CopyOnWriteArrayList\`;
* виняток одного слухача **не** зупиняє розсилку іншим.

### 3.4. Властивість precision

Кількість знаків після коми, з \`PropertyChangeSupport\`: \`addPropertyChangeListener\`, подія \`"precision"\` зі старим і новим значенням.

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`unsubscribe()\` | після \`try (var h = calc.subscribe(l)) { ... }\` \`listenerCount()\` повертається до 0, а наступне обчислення \`l\` не отримує |
| \`failingListener()\` | перший слухач кидає виняток — другий усе одно отримує подію |
| \`precisionEvent()\` | слухач отримує старе і нове значення |
`
    },
    {
      title: "Етап 4: Ресурси, форматування, Javadoc (3 б.)",
      content: `
### 4.1. HistoryLog — AutoCloseable

* \`HistoryLog(Path file)\` відкриває \`BufferedWriter\` у режимі дозапису.
* Формат рядка: \`2025-03-01 12:00:05 | 2 + 2 = 4\` (\`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")\`, числа — \`Locale.ROOT\`).
* \`close()\` ідемпотентний; запис після закриття → \`IllegalStateException\`.

**Cleaner як страховка.** Якщо \`HistoryLog\` став недосяжним без \`close()\`, дія очищення друкує в stderr \`HistoryLog was not closed!\`. Дія не повинна посилатися на сам \`HistoryLog\` — винесіть стан у статичний вкладений клас.

### 4.2. Suppressed-винятки

1. Напишіть тестовий ресурс, у якого і тіло \`try\`, і \`close()\` кидають винятки.
2. Тест \`tryWithResources()\`: основний виняток — з тіла, виняток \`close()\` — у \`getSuppressed()\`.
3. Метод \`runManually(...)\`: те саме **без** try-with-resources, через \`try/catch/finally\` і \`addSuppressed\`. Тест \`manualEquivalent()\` перевіряє, що результат однаковий.

У \`CalcDemo\` надрукуйте загальний час роботи у блоці \`finally\`.

### 4.3. ResultFormatter

| Метод / формат | Приклад |
| --- | --- |
| \`format(1234567.891, en-US)\` | \`1,234,567.891\` |
| \`format(1234567.891, de-DE)\` | \`1.234.567,891\` |
| \`format(1234567.891, uk-UA)\` | \`1 234 567,891\` |
| \`formatMachine(v)\` — \`Locale.ROOT\`, без групування | \`1234567.891\` |
| \`DecimalFormat("#,##0.00")\` з роздільником груп \`'\` | \`1'234'567.89\` |
| науковий \`0.###E0\` | \`1.235E6\` |
| відсотки — \`getPercentInstance\` | \`12%\` |

\`format\` — через \`NumberFormat.getInstance(locale)\` з поточним \`precision\`.

Тест \`ukrainianGroupingSeparator()\`: роздільник груп для uk-UA — **не** звичайний пробіл (код 32). Перевірте \`DecimalFormatSymbols.getInstance(Locale.forLanguageTag("uk-UA")).getGroupingSeparator()\`.

### 4.4. Formattable

\`Num implements Formattable\`:

| Виклик | Результат |
| --- | --- |
| \`String.format("%s", num)\` | \`3.5\` |
| \`String.format("%#s", num)\` (прапорець ALTERNATE) | \`Num[3.5]\` |
| \`String.format("[%-8s]", num)\` | \`[3.5     ]\` |

### 4.5. Дата і час

* \`ofLocalizedDateTime(FormatStyle.MEDIUM)\` для uk-UA і en-US;
* власний шаблон \`"EEEE, d MMMM yyyy"\` з локаллю.

### 4.6. Javadoc

* Усі публічні типи і методи: \`@param\`, \`@return\`, \`@throws\`, \`{@code ...}\`, \`{@link Expr}\`, \`@see\`, приклад через \`{@snippet : ...}\`, спецсимволи \`&lt;\` і \`&amp;\`.
* Перевизначені методи в \`Printer\` і \`Simplifier\` — \`{@inheritDoc}\`.
* \`package-info.java\` для кожного пакета.
* Генерація: \`./mvnw javadoc:javadoc\` або \`javadoc -d docs -sourcepath src/main/java -subpackages pl.mini.calc\` — **без попереджень** (\`-Xdoclint:all\`).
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
