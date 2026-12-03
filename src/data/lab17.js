export const lab17 = {
  id: "Lab17",
  title: "Лабораторна 17: Можливості мови — калькулятор виразів зі змінними",
  description: "Дерево виразу на sealed-records із компактними конструкторами й withers, обчислення і спрощення через зіставлення зі зразком (record patterns, when, вичерпність, домінування); власні checked- і unchecked-винятки з ланцюжками причин, Optional замість null; функціональні інтерфейси, композиція й посилання на методи; події зі слухачами й PropertyChangeSupport; AutoCloseable, try-with-resources, suppressed-винятки і Cleaner; форматування чисел і дат з урахуванням локалі, Formattable; документація Javadoc.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви напишете калькулятор, який розбирає рядок на зразок \`2 * (x + 3) - sqrt(16)\`, будує дерево виразу, спрощує й обчислює його, повідомляє слухачів про результати, веде журнал і форматує числа для різних локалей.

\`\`\`text
src/main/java/pl/mini/calc/
├── CalcDemo.java
├── CalcChecks.java   ← надано: перевірки до етапів (розкоментовуйте по черзі)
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
* Після кожного етапу розкоментуйте його блок \`STAGE N\` у \`CalcChecks\` і запустіть \`main\`.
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
      title: "Етап 1: Records і зіставлення зі зразком",
      content: `
### 1.1. Дерево виразу

**Op**

\`enum Op { ADD("+", 1), SUB("-", 1), MUL("*", 2), DIV("/", 2), POW("^", 3) }\`:

* поля — символ і пріоритет;
* \`double apply(double a, double b)\` — застосовує операцію до двох чисел: \`MUL.apply(3, 4)\` → \`12.0\`, \`POW.apply(2, 10)\` → \`1024.0\`;
* ділення на нуль → \`EvalException("division by zero")\`;
* лише \`POW\` правоасоціативний: \`2 ^ 3 ^ 2 = 2 ^ (3 ^ 2)\`.

**Records**

| Record | Що позначає | Вимоги |
| --- | --- | --- |
| \`Num(double value)\` | число: \`3.5\` | лише скінченні числа, інакше \`IllegalArgumentException\`; додатковий конструктор \`Num(int value)\` |
| \`Var(String name)\` | змінна: \`x\` | ім'я — непорожній ідентифікатор: літера, далі літери, цифри або \`_\` (перевірка в компактному конструкторі) |
| \`Neg(Expr inner)\` | унарний мінус: \`-x\` | |
| \`Bin(Op op, Expr left, Expr right)\` | бінарна операція: \`x + 3\` | |
| \`Call(String function, Expr argument)\` | виклик функції: \`sqrt(16)\` | |

Усі поля — non-null (\`Objects.requireNonNull\`). Статична фабрика \`Expr.parse(String)\` делегує парсеру з етапу 2.

**Evaluator**

\`static double eval(Expr e, Env env)\` обчислює значення виразу; значення змінних бере з \`env\`: \`2 * (x + 3) - sqrt(16)\` при \`x = 4\` → \`10.0\`. Невідома змінна → \`EvalException("unknown variable: y")\`. Реалізація — вичерпний \`switch\` без \`default\` (див. «Швидке повторення теорії»).

**Матеріал:** [Records → Компактний конструктор](#05-records/sec-1-h0) · [Records → Додаткові конструктори](#05-records/sec-1-h1) · [Зіставлення зі зразком → Вичерпність і sealed-ієрархії](#05-pattern-matching/sec-5)

### 1.2. Printer

\`String print(Expr e)\` перетворює дерево назад на рядок: операції через пробіли (\`x + 3\`), функції як \`sqrt(x)\`. Друкує вираз з **мінімальною** кількістю дужок з урахуванням пріоритету й асоціативності:

| Дерево | Результат |
| --- | --- |
| \`Bin(MUL, Bin(ADD, x, 3), 2)\` | \`(x + 3) * 2\` |
| \`Bin(SUB, a, Bin(SUB, b, c))\` | \`a - (b - c)\` |
| \`Bin(ADD, a, Bin(ADD, b, c))\` | \`a + b + c\` |

**Матеріал:** [Зіставлення зі зразком → Зразки records](#05-pattern-matching/sec-4) · [Перелічення (enum) → Поля, конструктори й методи](#04-enums/sec-2)

### 1.3. Simplifier

\`Expr simplify(Expr e)\` повертає **новий** вираз, рівносильний \`e\`, але простіший: спершу спрощує операнди, потім застосовує до самого вузла правила з таблиці. Реалізація — рекурсивно, через \`switch\` з **вкладеними** record patterns і \`when\`:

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

**Матеріал:** [Зіставлення зі зразком → Зразки records](#05-pattern-matching/sec-4) · [Зіставлення зі зразком → Guard-умови when](#05-pattern-matching/sec-3) · [Records → Локальні records замість анонімних типів](#05-records/sec-4)

### 1.4. Новий вузол Abs

1. Додайте \`record Abs(Expr inner)\` до \`permits\` інтерфейсу \`Expr\`.
2. Скомпілюйте: компілятор сам покаже кожен \`switch\`, що перестав бути вичерпним.
3. Доповніть \`eval\`, \`Printer\` (\`|x - 3|\`) і \`Simplifier\` (\`|Num v|\` → \`Num(|v|)\`, \`||x||\` → \`|x|\`).
4. Парсер: \`abs(...)\` і далі розбирається як \`Call\`; \`Simplifier\` перетворює \`Call("abs", e)\` на \`Abs(e)\`.

**Матеріал:** [Зіставлення зі зразком → Вичерпність і sealed-ієрархії](#05-pattern-matching/sec-5) · [Зіставлення зі зразком → Домінування гілок](#05-pattern-matching/sec-6)
`
    },
    {
      title: "Етап 2: Розбір, винятки й Optional",
      content: `
### 2.1. Parser — рекурсивний спуск

\`static Expr parse(String input) throws ParseException\` перетворює рядок на дерево виразу: \`"2 * (x + 3)"\` → \`Bin(MUL, Num(2), Bin(ADD, Var(x), Num(3)))\`. Пробіли між елементами не важливі. Синтаксична помилка (незакрита дужка, оператор без операнда, невідомий символ) → \`ParseException\` з позицією помилки: \`"2 * (3 + 4"\` → \`"expected ')' at position 10"\`.

\`Lexer\` спершу розбиває рядок на токени (числа, ідентифікатори, оператори, дужки) з їхніми позиціями, а \`Parser\` будує з них дерево за граматикою (\`^\` правоасоціативний: \`2 ^ 3 ^ 2\` → \`512\`; \`-x ^ 2\` при \`x = 3\` → \`-9\`):

\`\`\`text
expr    := term (('+'|'-') term)*
term    := unary (('*'|'/') unary)*
unary   := '-' unary | power
power   := primary ('^' unary)?
primary := число | ідентифікатор | ідентифікатор '(' expr ')' | '(' expr ')'
\`\`\`

**Матеріал:** [Винятки → Checked і unchecked](#05-exceptions/sec-1) · [Винятки → Кидання винятків](#05-exceptions/sec-3)

### 2.2. Винятки

| Клас | Тип | Вимоги |
| --- | --- | --- |
| \`ParseException extends Exception\` | **checked** | поле \`position\`; повідомлення \`"expected ')' at position 10"\`; методи парсера оголошують \`throws ParseException\` |
| \`EvalException extends RuntimeException\` | **unchecked** | конструктори \`(String)\` і \`(String, Throwable cause)\` |

\`Functions.get(name)\` для невідомої функції кидає \`EvalException("unknown function: foo")\`, обгорнувши внутрішній \`NoSuchElementException\` як **причину**. У \`CalcDemo\` надрукуйте ланцюжок причин через \`getCause()\`.

**Матеріал:** [Винятки → Власні типи винятків](#05-exceptions/sec-5) · [Винятки → Повторне кидання та ланцюжки причин](#05-exceptions/sec-4) · [Винятки → Checked і unchecked](#05-exceptions/sec-1)

### 2.3. Env і Optional

\`Env\` — незмінний набір значень змінних. \`Env.empty()\` — без жодної змінної.

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`Optional<Double> lookup(String name)\` | значення змінної або \`Optional.empty()\`, якщо її немає | змінні — у \`Map<String, Double>\` |
| \`OptionalDouble lookupDouble(String name)\` | те саме, але як \`OptionalDouble\` | |
| \`Env with(String name, double value)\` | повертає **новий** \`Env\` з доданою (або заміненою) змінною; старий не змінюється | |
| \`double sumDefined(List<Double> values)\` | сума елементів списку без \`null\`: \`[1.0, null, 2.5]\` → \`3.5\` | \`Objects.requireNonNullElse\` |
| \`List<String> variables(Expr e)\` | імена змінних виразу в порядку появи, без повторів: \`x * y + x\` → \`[x, y]\` | без змінних — **порожній список**, а не \`Optional\` |

Заборонено:

* \`optional.get()\` без перевірки;
* \`Optional\` як поле чи параметр;
* \`optional.isPresent() ? optional.get() : ...\`.

Замість цього — \`orElse\`, \`orElseGet\`, \`orElseThrow\`, \`map\`, \`filter\`, \`ifPresentOrElse\`, \`or\`.

**Матеріал:** [null і Optional → Робота без розпакування](#05-null-optional/sec-2-h2) · [null і Optional → Антипатерни](#05-null-optional/sec-2-h3) · [null і Optional → Заміни операторів для null](#05-null-optional/sec-3)

### Перевірка

Розкоментуйте блок \`STAGE 2\` у \`CalcChecks\` і запустіть \`main\`: кожен рядок друкує \`OK\`, \`FAIL\` (з очікуваним і фактичним значенням) або \`TODO\`.
`
    },
    {
      title: "Етап 3: Функціональні інтерфейси й події",
      content: `
### 3.1. Functions — реєстр функцій

\`Map<String, DoubleUnaryOperator>\` з \`sqrt\`, \`abs\`, \`sin\`, \`cos\`, \`ln\` через **посилання на методи** (\`Math::sqrt\`, ...).

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`DoubleUnaryOperator get(String name)\` | повертає функцію за назвою | невідома → \`EvalException\` (див. 2.2) |
| \`void register(String name, DoubleUnaryOperator f)\` | додає (або замінює) функцію: після \`register("twice", v -> 2 * v)\` вираз \`twice(3)\` дає \`6\` | |
| \`void compose(String newName, String first, String second)\` | реєструє під назвою \`newName\` функцію «спершу \`first\`, потім \`second\`»: \`compose("sqrtabs", "abs", "sqrt")\` → \`sqrtabs(-16) = 4\` | \`first.andThen(second)\` |

Власний інтерфейс для функції \`clamp(x, lo, hi)\`:

\`\`\`java
@FunctionalInterface
interface DoubleTriOperator { double apply(double a, double b, double c); }
\`\`\`

**Матеріал:** [Функціональні інтерфейси й лямбди → Посилання на методи](#05-functional-interfaces/sec-3-h1) · [Функціональні інтерфейси й лямбди → Композиція функцій](#05-functional-interfaces/sec-2) · [Функціональні інтерфейси й лямбди → Функціональні інтерфейси](#05-functional-interfaces/sec-0)

### 3.2. Стандартні функціональні інтерфейси

Використайте кожен хоча б раз у \`CalcDemo\`:

| Інтерфейс | Для чого |
| --- | --- |
| \`Supplier<Env>\` | змінні за замовчуванням |
| \`Predicate<Expr>\` | \`isConstant\` |
| \`Function<Expr, String>\` | \`printer\` |
| \`BiFunction<Expr, Env, Double>\` | \`evaluator\` |

**Матеріал:** [Функціональні інтерфейси й лямбди → Стандартні інтерфейси java.util.function](#05-functional-interfaces/sec-1)

### 3.3. Події

\`\`\`java
record EvaluationEvent(String input, double result, Duration elapsed) { }

interface EvaluationListener {
    void onEvaluated(EvaluationEvent e);
    default void onError(String input, Exception ex) { }
}
\`\`\`

\`Calculator\` — видавець подій:

* \`double evaluate(String input, Env env) throws ParseException\` розбирає й обчислює рядок, повертає результат і повідомляє слухачів: успіх → \`onEvaluated\` з рядком, результатом і тривалістю; помилка → \`onError\`, після чого виняток прокидається далі;
* \`AutoCloseable subscribe(EvaluationListener l)\` повертає дескриптор; його \`close()\` відписує слухача;
* \`int listenerCount()\`;
* слухачі — у \`CopyOnWriteArrayList\`;
* виняток одного слухача **не** зупиняє розсилку іншим.

**Матеріал:** [Події](#05-events/sec-0) · [Події → Потокобезпечність і поведінка розсилки](#05-events/sec-2) · [Події → Витоки пам'яті](#05-events/sec-3)

### 3.4. Властивість precision

\`Calculator.setPrecision(int precision)\` задає кількість знаків після коми в результатах і повідомляє слухачів через \`PropertyChangeSupport\`: \`addPropertyChangeListener\`, подія \`"precision"\` зі старим і новим значенням.

**Матеріал:** [Події → PropertyChangeSupport](#05-events/sec-4)

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`unsubscribe()\` | після \`try (var h = calc.subscribe(l)) { ... }\` \`listenerCount()\` повертається до 0, а наступне обчислення \`l\` не отримує |
| \`failingListener()\` | перший слухач кидає виняток — другий усе одно отримує подію |
| \`precisionEvent()\` | слухач отримує старе і нове значення |
`
    },
    {
      title: "Етап 4: Ресурси, форматування, Javadoc",
      content: `
### 4.1. HistoryLog — AutoCloseable

Журнал обчислень: \`void write(String input, double result)\` дописує у файл один рядок з часом, виразом і результатом.

* \`HistoryLog(Path file)\` відкриває \`BufferedWriter\` у режимі дозапису.
* Формат рядка: \`2025-03-01 12:00:05 | 2 + 2 = 4\` (\`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")\`, числа — \`Locale.ROOT\`).
* \`close()\` ідемпотентний; запис після закриття → \`IllegalStateException\`.

**Cleaner як страховка.** Якщо \`HistoryLog\` став недосяжним без \`close()\`, дія очищення друкує в stderr \`HistoryLog was not closed!\`. Дія не повинна посилатися на сам \`HistoryLog\` — винесіть стан у статичний вкладений клас.

**Матеріал:** [Керування ресурсами → Реалізація AutoCloseable](#05-resource-management/sec-2) · [Керування ресурсами → Cleaner: страховка на випадок забутого close](#05-resource-management/sec-3)

### 4.2. Suppressed-винятки

1. Напишіть тестовий ресурс, у якого і тіло \`try\`, і \`close()\` кидають винятки.
2. Тест \`tryWithResources()\`: основний виняток — з тіла, виняток \`close()\` — у \`getSuppressed()\`.
3. Метод \`runManually(...)\`: те саме **без** try-with-resources, через \`try/catch/finally\` і \`addSuppressed\`. Тест \`manualEquivalent()\` перевіряє, що результат однаковий.

У \`CalcDemo\` надрукуйте загальний час роботи у блоці \`finally\`.

**Матеріал:** [Керування ресурсами → Як компілятор розгортає try-with-resources](#05-resource-management/sec-1-h0) · [Винятки → Корисні методи Throwable](#05-exceptions/sec-7)

### 4.3. ResultFormatter

\`new ResultFormatter(int precision)\` форматує результати для людини й для машини; \`precision\` — найбільша кількість знаків після коми.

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

**Матеріал:** [Форматування чисел: NumberFormat](#05-formatting/sec-2) · [Форматування → Власні шаблони: DecimalFormat](#05-formatting/sec-2-h0) · [Форматування → Змінені символи локалі](#05-formatting/sec-2-h1)

### 4.4. Formattable

\`Num implements Formattable\`:

| Виклик | Результат |
| --- | --- |
| \`String.format("%s", num)\` | \`3.5\` |
| \`String.format("%#s", num)\` (прапорець ALTERNATE) | \`Num[3.5]\` |
| \`String.format("[%-8s]", num)\` | \`[3.5     ]\` |

**Матеріал:** [Форматування → Власні типи: інтерфейс Formattable](#05-formatting/sec-3)

### 4.5. Дата і час

* \`ofLocalizedDateTime(FormatStyle.MEDIUM)\` для uk-UA і en-US;
* власний шаблон \`"EEEE, d MMMM yyyy"\` з локаллю.

**Матеріал:** [Форматування → Стандартні формати](#05-formatting/sec-4-h0) · [Форматування → Власні шаблони](#05-formatting/sec-4-h1)

### 4.6. Javadoc

* Усі публічні типи і методи: \`@param\`, \`@return\`, \`@throws\`, \`{@code ...}\`, \`{@link Expr}\`, \`@see\`, приклад через \`{@snippet : ...}\`, спецсимволи \`&lt;\` і \`&amp;\`.
* Перевизначені методи в \`Printer\` і \`Simplifier\` — \`{@inheritDoc}\`.
* \`package-info.java\` для кожного пакета.
* Генерація: \`./mvnw javadoc:javadoc\` або \`javadoc -d docs -sourcepath src/main/java -subpackages pl.mini.calc\` — **без попереджень** (\`-Xdoclint:all\`).
* Бонус (JDK 23+): перепишіть документацію одного класу Markdown-коментарями \`///\`.

Закомітьте (без згенерованого \`docs/\`), позначте тегом \`lab17\` і запуште.

**Матеріал:** [Javadoc → Блокові теги](#05-javadoc/sec-1) · [Javadoc → Вбудовані теги](#05-javadoc/sec-2) · [Javadoc → Документація пакетів і модулів](#05-javadoc/sec-7) · [Javadoc → Генерування документації](#05-javadoc/sec-8)
`
    }
  ]
};
