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
├── eval/      Env, Evaluator, Functions, DoubleTriOperator, EvalException
├── parse/     Lexer, Parser, ParseException
├── events/    EvaluationEvent, EvaluationListener, Calculator
├── io/        HistoryLog
├── format/    ResultFormatter
└── package-info.java (у кожному пакеті)
src/test/java/pl/mini/calc/
├── CalcTest.java       ← надано
└── LanguageTest.java   ← ваш: тести з етапів 3 і 4
\`\`\`

### Правила

* JDK **21+**. Без сторонніх бібліотек.
* \`null\` не повертає жоден публічний метод: відсутність значення — \`Optional\` або порожня колекція, помилка — виняток.
* Кожен публічний тип і метод має Javadoc (етап 4).
* Після кожного етапу розкоментуйте його блок \`STAGE N\` у \`CalcChecks\` і запустіть \`main\`.
* Частини класів і методів у стартері немає, їх ви створюєте самі: \`Abs\` (1.4), другий конструктор \`EvalException\` (2.2), \`Env.variables\` (2.3), \`DoubleTriOperator\` (3.1), \`Calculator.listenerCount\` (3.3), \`LanguageTest\` і всі \`package-info.java\`.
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
* ділення на нуль → \`EvalException("division by zero")\`. Перевіряйте \`b == 0\` самі: для \`double\` Java не кидає виняток, а повертає \`Infinity\` або \`NaN\`;
* лише \`POW\` правоасоціативний: \`2 ^ 3 ^ 2 = 2 ^ (3 ^ 2)\`.

**Records**

| Record | Що позначає | Вимоги |
| --- | --- | --- |
| \`Num(double value)\` | число: \`3.5\` | лише скінченні числа, інакше \`IllegalArgumentException\`; додатковий конструктор \`Num(int value)\` |
| \`Var(String name)\` | змінна: \`x\` | ім'я — непорожній ідентифікатор: латинська літера, далі латинські літери, цифри або \`_\` (перевірка в компактному конструкторі), інакше \`IllegalArgumentException\`: \`""\`, \`"2x"\` |
| \`Neg(Expr inner)\` | унарний мінус: \`-x\` | |
| \`Bin(Op op, Expr left, Expr right)\` | бінарна операція: \`x + 3\` | withers \`withLeft(Expr)\` і \`withRight(Expr)\` повертають **новий** \`Bin\` з одним заміненим операндом |
| \`Call(String function, Expr argument)\` | виклик функції: \`sqrt(16)\` | |

Усі поля — non-null (\`Objects.requireNonNull\` у компактному конструкторі): \`new Neg(null)\` і \`new Var(null)\` → \`NullPointerException\`. У \`Var\` перевіряйте \`null\` **перед** форматом імені. Статична фабрика \`Expr.parse(String)\` делегує парсеру з етапу 2.

**Evaluator**

\`static double eval(Expr e, Env env)\` обчислює значення виразу; значення змінних бере з \`env\`: \`2 * (x + 3) - sqrt(16)\` при \`x = 4\` → \`10.0\`. Невідома змінна → \`EvalException("unknown variable: y")\`. Реалізація — вичерпний \`switch\` без \`default\` (див. «Швидке повторення теорії»).

> **Зверніть увагу:** \`eval\` пишеться зараз, але запрацює лише на етапі 2: йому потрібні \`Env.lookup\` і \`Functions.get\`, які поки що кидають \`UnsupportedOperationException("TODO")\`. Блок \`STAGE 1\` його не викликає.

**Матеріал:** [Records → Компактний конструктор](#05-records/sec-1-h0) · [Records → Додаткові конструктори](#05-records/sec-1-h1) · [Records → «Зміна» без зміни: withers](#05-records/sec-2) · [Зіставлення зі зразком → Вичерпність і sealed-ієрархії](#05-pattern-matching/sec-5)

### 1.2. Printer

\`String print(Expr e)\` перетворює дерево назад на рядок: операції через пробіли (\`x + 3\`), функції як \`sqrt(x)\`. Друкує вираз з **мінімальною** кількістю дужок з урахуванням пріоритету й асоціативності:

| Дерево | Результат |
| --- | --- |
| \`Bin(MUL, Bin(ADD, x, 3), 2)\` | \`(x + 3) * 2\` |
| \`Bin(SUB, a, Bin(SUB, b, c))\` | \`a - (b - c)\` |
| \`Bin(ADD, a, Bin(ADD, b, c))\` | \`a + b + c\` |
| \`Bin(SUB, Bin(SUB, a, b), c)\` | \`a - b - c\` |
| \`Bin(POW, 2, Bin(POW, 3, 2))\` | \`2 ^ 3 ^ 2\` |
| \`Bin(POW, Bin(POW, 2, 3), 2)\` | \`(2 ^ 3) ^ 2\` |
| \`Neg(Bin(ADD, x, 1))\` | \`-(x + 1)\` |
| \`Neg(Bin(POW, x, 2))\` | \`-x ^ 2\` |
| \`Bin(POW, Neg(x), 2)\` | \`(-x) ^ 2\` |

Коли операнд беруть у дужки:

| Де стоїть операнд | Дужки потрібні, якщо |
| --- | --- |
| лівий операнд \`Bin\` | це \`Bin\` з **нижчим** пріоритетом; для \`POW\` — також інший \`POW\`, \`Neg\` або від'ємний \`Num\` |
| правий операнд \`Bin\` | це \`Bin\` з **нижчим** пріоритетом або з **таким самим**, якщо зовнішня операція — \`SUB\` чи \`DIV\` |
| операнд \`Neg\` | це \`Bin\`, крім \`POW\` |
| аргумент \`Call\` | ніколи: дужки вже є в самому виклику |

Цілі числа друкуйте без \`.0\`: \`Num(3)\` → \`3\`, \`Num(2.5)\` → \`2.5\`. \`String.valueOf(3.0)\` дає \`3.0\`, тож цілі значення обробіть окремо.

**Матеріал:** [Зіставлення зі зразком → Зразки records](#05-pattern-matching/sec-4) · [Перелічення (enum) → Поля, конструктори й методи](#04-enums/sec-2)

### 1.3. Simplifier

\`Expr simplify(Expr e)\` повертає **новий** вираз, рівносильний \`e\`, але простіший: спершу спрощує операнди, потім застосовує до самого вузла правила з таблиці. Реалізація — рекурсивно, через \`switch\` з **вкладеними** record patterns і \`when\`:

| Правило | Приклад |
| --- | --- |
| обчислення констант | \`2 + 3\` → \`5\` |
| \`x * 1\`, \`1 * x\`, \`x + 0\`, \`0 + x\`, \`x - 0\`, \`x / 1\`, \`x ^ 1\` → \`x\` | \`y * 1 + 0\` → \`y\` |
| \`x * 0\`, \`0 * x\` → \`0\` | |
| \`x - x\` → \`0\` (для однакових \`Var\`) | |
| \`-(-x)\` → \`x\`, \`-(Num v)\` → \`Num(-v)\` | \`-(3)\` → \`-3\` |

Приклад, де працюють кілька правил: \`(x + 0) * (2 + 3)\` → \`x * 5\`. Якщо жодне правило не підходить, результат — той самий вузол зі спрощеними операндами.

Для одночасного зіставлення двох операндів використайте **локальний record**:

\`\`\`java
record Pair(Expr l, Expr r) {}
switch (new Pair(l, r)) {
    case Pair(Num(var a), Num(var b)) when ... -> ...                     // обчислення констант
    case Pair(var x, Num(var b)) when op == Op.MUL && b == 1 -> x;        // x * 1
    ...
    case Pair(var x, var y) -> new Bin(op, x, y);                         // жодне правило не підійшло
}
\`\`\`

На що звернути увагу:

* Остання гілка без \`when\` обов'язкова: гілки з \`when\` не роблять \`switch\` вичерпним. Поставите її вище за інші — буде помилка компіляції (домінування).
* Константи **не** обчислюйте, якщо це ділення на нуль або результат нескінченний: \`1 / 0\` і \`10 ^ 400\` лишаються як є. Інакше \`simplify\` кине виняток, а помилку має повідомляти \`eval\`.
* У \`Call\` спрощується лише аргумент: \`sqrt(8 * 2)\` → \`sqrt(16)\`, а не \`4\`.
* \`x / x\` не спрощується: \`x\` може дорівнювати нулю.

> **Пастка:** \`-0.0\` і \`0.0\` — рівні для \`==\`, але **не** для \`equals\` у record: \`new Num(-0.0).equals(new Num(0))\` → \`false\`. Тому для \`-(0)\` повертайте \`new Num(0)\`, а не \`new Num(-v)\`.

**Матеріал:** [Зіставлення зі зразком → Зразки records](#05-pattern-matching/sec-4) · [Зіставлення зі зразком → Guard-умови when](#05-pattern-matching/sec-3) · [Records → Локальні records замість анонімних типів](#05-records/sec-4)

### 1.4. Новий вузол Abs

\`Abs\` — модуль виразу. Мета пункту — побачити, як \`sealed\` допомагає розширювати ієрархію: про забуті місця нагадує компілятор.

1. Створіть \`record Abs(Expr inner) implements Expr\` (поле — non-null) і додайте \`Abs\` до \`permits\` інтерфейсу \`Expr\`.
2. Скомпілюйте, нічого більше не змінюючи. Очікувана помилка: \`the switch expression does not cover all possible input values\`. Maven може показати лише **один** такий файл за раз: виправте його й скомпілюйте знову, доки помилки не зникнуть.
3. Доповніть кожен \`switch\`:
   * \`eval\` — \`Math.abs\` від значення операнда;
   * \`Printer\` — \`|x - 3|\`, дужки всередині не потрібні;
   * \`Simplifier\` — спершу спрощує операнд, далі \`|Num v|\` → \`Num(|v|)\` і \`||x||\` → \`|x|\`.
4. Парсер не змінюється: \`abs(...)\` і далі розбирається як \`Call\`. На \`Abs\` його перетворює \`Simplifier\`: \`Call("abs", e)\` → \`Abs(e)\`, після чого діють правила для \`Abs\`. Отже, \`abs(x - 3)\` → \`|x - 3|\`, а \`abs(0 - 3)\` → \`3\`.

> **Зверніть увагу:** якщо в \`switch\` за \`Expr\` є \`default\`, компілятор про нього **не** попередить, і новий вузол мовчки потрапить у \`default\`. Саме тому \`default\` тут не використовуємо.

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

Як перейти від граматики до коду:

* Кожне правило — окремий приватний метод: \`expr()\`, \`term()\`, \`unary()\`, \`power()\`, \`primary()\`. Назва правила праворуч — це виклик відповідного методу.
* \`( ... )*\` — цикл \`while\`. Нове дерево стає **лівим** операндом наступного: \`1 - 2 - 3\` → \`Bin(SUB, Bin(SUB, 1, 2), 3)\`.
* \`( ... )?\` — один \`if\`. Правоасоціативність \`^\` дає рекурсія: показник степеня розбирає \`unary()\`, тому \`2 ^ -x\` теж правильний вираз.
* Число — цифри й необов'язкова дробова частина: \`3\`, \`3.14\`. Форми \`.5\`, \`3.\` і \`1e3\` не підтримуються. Мінус не є частиною числа: \`-3\` → \`Neg(Num(3))\`.
* Ідентифікатор — за тими самими правилами, що й ім'я у \`Var\`.

**Позиція помилки** — індекс символу від нуля, з якого починається неочікуваний токен. Якщо рядок закінчився зарано, позиція дорівнює його довжині.

| Вхід | Позиція | Чому |
| --- | --- | --- |
| \`"2 * (3 + 4"\` | 10 | рядок закінчився, а дужку не закрито; повідомлення рівно \`expected ')' at position 10\` |
| \`"2 +"\` | 3 | немає правого операнда |
| \`""\` | 0 | немає жодного операнда |
| \`"2 $ 3"\` | 2 | невідомий символ \`$\` |
| \`"2 3"\` | 2 | зайвий токен після виразу |
| \`"2 + 3)"\` | 5 | зайва дужка після виразу |

Текст повідомлення, крім першого рядка, — на ваш вибір.

> **Пастка:** останні два випадки легко пропустити. Метод \`expr()\` розбере \`2\` і спокійно завершиться, а \`3\` загубиться. Тому після \`expr()\` метод \`parse\` має перевірити, що токени закінчилися.

**Матеріал:** [Винятки → Checked і unchecked](#05-exceptions/sec-1) · [Винятки → Кидання винятків](#05-exceptions/sec-3)

### 2.2. Винятки

| Клас | Тип | Вимоги |
| --- | --- | --- |
| \`ParseException extends Exception\` | **checked** | надано: поле \`position\`; \`" at position 10"\` конструктор дописує **сам**, тож передавайте лише \`"expected ')'"\` і позицію; методи парсера оголошують \`throws ParseException\` |
| \`EvalException extends RuntimeException\` | **unchecked** | конструктори \`(String)\` і \`(String, Throwable cause)\` |

\`Functions.get(name)\` для невідомої функції кидає \`EvalException("unknown function: foo")\`, обгорнувши внутрішній \`NoSuchElementException\` як **причину**:

1. приватний метод шукає функцію в реєстрі й кидає \`NoSuchElementException\`, якщо її немає;
2. \`get\` перехоплює його й кидає \`new EvalException("unknown function: " + name, e)\`. Якщо забути \`e\`, \`getCause()\` поверне \`null\` і причина загубиться.

> **Зверніть увагу:** \`Functions.get\` і сам реєстр із п'ятьма функціями (пункт 3.1) потрібні вже зараз: \`sqrt(16)\` і \`foo(1)\` є в блоці \`STAGE 2\`. На етапі 3 лишаються \`register\` і \`compose\`.

У \`CalcDemo\` надрукуйте ланцюжок причин: у циклі переходьте до \`getCause()\`, доки не отримаєте \`null\`. Для \`foo(1)\` має вийти два рядки (текст другого — на ваш вибір):

\`\`\`text
pl.mini.calc.eval.EvalException: unknown function: foo
java.util.NoSuchElementException: no function in the registry: foo
\`\`\`

**Матеріал:** [Винятки → Власні типи винятків](#05-exceptions/sec-5) · [Винятки → Повторне кидання та ланцюжки причин](#05-exceptions/sec-4) · [Винятки → Checked і unchecked](#05-exceptions/sec-1)

### 2.3. Env і Optional

\`Env\` — незмінний набір значень змінних. \`Env.empty()\` — без жодної змінної.

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`Optional<Double> lookup(String name)\` | значення змінної або \`Optional.empty()\`, якщо її немає | змінні — у \`Map<String, Double>\` |
| \`OptionalDouble lookupDouble(String name)\` | те саме, але як \`OptionalDouble\` | |
| \`Env with(String name, double value)\` | повертає **новий** \`Env\` з доданою (або заміненою) змінною; старий не змінюється | |
| \`static double sumDefined(List<Double> values)\` | сума елементів списку без \`null\`: \`[1.0, null, 2.5]\` → \`3.5\` | \`Objects.requireNonNullElse\` |
| \`static List<String> variables(Expr e)\` | імена змінних виразу в порядку появи, без повторів: \`x * y + x\` → \`[x, y]\` | без змінних — **порожній список**, а не \`Optional\` |

Підказки:

* \`with\` копіює \`Map\`, змінює копію і створює з неї новий \`Env\`. Якщо змінити наявну \`Map\`, перевірка \`Env is immutable\` покаже \`FAIL\`.
* \`lookup\` — \`Optional.ofNullable(...)\`: \`Map.get\` повертає \`null\`, якщо ключа немає, а \`Optional.of(null)\` кидає \`NullPointerException\`.
* \`lookupDouble\` побудуйте з \`lookup\` через \`map(OptionalDouble::of)\` і \`orElseGet(OptionalDouble::empty)\`.
* У \`sumDefined\` змінна циклу має тип \`Double\`, а не \`double\`: розпакування \`null\` кидає \`NullPointerException\`. Для тестових даних беріть \`Arrays.asList\`, бо \`List.of\` не приймає \`null\`.
* \`variables\` обходить дерево рекурсивно через \`switch\` (не забудьте \`Abs\`) і збирає імена в \`LinkedHashSet\`: він зберігає порядок і відкидає повтори.

Заборонено:

* \`optional.get()\` без перевірки;
* \`Optional\` як поле чи параметр;
* \`optional.isPresent() ? optional.get() : ...\`.

Замість цього — \`orElse\`, \`orElseGet\`, \`orElseThrow\`, \`map\`, \`filter\`, \`ifPresentOrElse\`, \`or\`.

**Матеріал:** [null і Optional → Робота без розпакування](#05-null-optional/sec-2-h2) · [null і Optional → Антипатерни](#05-null-optional/sec-2-h3) · [null і Optional → Заміни операторів для null](#05-null-optional/sec-3)

### Перевірка

Розкоментуйте блок \`STAGE 2\` у \`CalcChecks\` і запустіть \`main\`: кожен рядок друкує \`OK\`, \`FAIL\` (з очікуваним і фактичним значенням) або \`TODO\`.

Самого блоку замало: \`"2 3"\`, \`"2 + 3)"\`, \`variables\` і \`Abs\` він не перевіряє. Викличте їх у \`CalcDemo\` і порівняйте з таблицями вище.
`
    },
    {
      title: "Етап 3: Функціональні інтерфейси й події",
      content: `
### 3.1. Functions — реєстр функцій

\`Map<String, DoubleUnaryOperator>\` з \`sqrt\`, \`abs\`, \`sin\`, \`cos\`, \`ln\` через **посилання на методи** (\`Math::sqrt\`, ...). Натуральний логарифм у Java — \`Math::log\`.

Реєстр має бути **змінною** \`Map\`: \`Map.of(...)\` незмінна, і \`register\` упаде з \`UnsupportedOperationException\`. Скопіюйте її в \`new HashMap<>(Map.of(...))\`.

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`DoubleUnaryOperator get(String name)\` | повертає функцію за назвою | невідома → \`EvalException\` (див. 2.2) |
| \`void register(String name, DoubleUnaryOperator f)\` | додає (або замінює) функцію: після \`register("twice", v -> 2 * v)\` вираз \`twice(3)\` дає \`6\` | |
| \`void compose(String newName, String first, String second)\` | реєструє під назвою \`newName\` функцію «спершу \`first\`, потім \`second\`»: \`compose("sqrtabs", "abs", "sqrt")\` → \`sqrtabs(-16) = 4\` | \`first.andThen(second)\` |

\`compose\` бере обидві функції через \`get\`, тож невідома назва → \`EvalException\`. Порядок важливий: \`f.andThen(g)\` — спершу \`f\`, а \`f.compose(g)\` — спершу \`g\`.

Стандартного функціонального інтерфейсу для трьох \`double\` немає, тому для функції \`clamp(x, lo, hi)\` потрібен власний. \`clamp\` обмежує \`x\` проміжком від \`lo\` до \`hi\`: \`clamp(15, 0, 10)\` → \`10.0\`, \`clamp(-5, 0, 10)\` → \`0.0\`, \`clamp(7, 0, 10)\` → \`7.0\`.

\`\`\`java
@FunctionalInterface
interface DoubleTriOperator { double apply(double a, double b, double c); }
\`\`\`

Інтерфейс покладіть у пакет \`eval\`, а \`clamp\` створіть лямбдою в \`CalcDemo\` і надрукуйте три приклади. У виразах \`clamp\` **не** працює: \`Call\` має лише один аргумент. Парсер і реєстр для неї не змінюйте.

**Матеріал:** [Функціональні інтерфейси й лямбди → Посилання на методи](#05-functional-interfaces/sec-3-h1) · [Функціональні інтерфейси й лямбди → Композиція функцій](#05-functional-interfaces/sec-2) · [Функціональні інтерфейси й лямбди → Функціональні інтерфейси](#05-functional-interfaces/sec-0)

### 3.2. Стандартні функціональні інтерфейси

Використайте кожен хоча б раз у \`CalcDemo\`:

| Інтерфейс | Змінна | Що робить | Приклад |
| --- | --- | --- | --- |
| \`Supplier<Env>\` | \`defaults\` | створює \`Env\` зі змінними за замовчуванням \`pi\` та \`e\` | \`defaults.get().lookup("pi")\` → \`Optional[3.141592653589793]\` |
| \`Predicate<Expr>\` | \`isConstant\` | чи немає у виразі змінних (\`Env.variables\`) | \`2 + 2\` → \`true\`, \`x + 2\` → \`false\` |
| \`Function<Expr, String>\` | \`printer\` | посилання на \`Printer.print\` | \`2*(x+3)\` → \`2 * (x + 3)\` |
| \`BiFunction<Expr, Env, Double>\` | \`evaluator\` | посилання на \`Evaluator.eval\` | \`2 * pi\` з \`defaults\` → \`6.283185307179586\` |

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
* \`int listenerCount()\` — скільки слухачів підписано зараз;
* слухачі — у \`CopyOnWriteArrayList\`;
* виняток одного слухача **не** зупиняє розсилку іншим;
* \`close()\` відписує всіх слухачів обчислень. Повторний виклик нічого не робить.

Як побудувати \`evaluate\`:

1. Запам'ятайте \`System.nanoTime()\`, розберіть і обчисліть рядок у \`try\`. Тривалість — \`Duration.ofNanos(...)\`.
2. \`catch (ParseException | EvalException ex)\`: повідомте \`onError\` і зробіть \`throw ex;\`. Обгортати виняток не треба.
3. \`onEvaluated\` викликайте **після** цього \`try\`, а не всередині: у \`try\` має бути лише те, що справді може завершитися помилкою обчислення.

Щоб слухачі не впливали один на одного, **кожен** виклик слухача (і \`onEvaluated\`, і \`onError\`) має власний \`try/catch (RuntimeException)\` усередині циклу. Якщо \`try\` охоплює весь цикл, перший виняток зупинить розсилку. Перехоплений виняток надрукуйте в stderr: рядок про \`broken listener\` під час \`STAGE 3\` — це нормально.

> **Зверніть увагу:** \`evaluate\` повертає і передає слухачам **неокруглений** результат. Властивість \`precision\` (3.4) на нього не впливає.

**Матеріал:** [Події](#05-events/sec-0) · [Події → Потокобезпечність і поведінка розсилки](#05-events/sec-2) · [Події → Витоки пам'яті](#05-events/sec-3)

### 3.4. Властивість precision

\`Calculator.setPrecision(int precision)\` задає кількість знаків після коми в результатах і повідомляє слухачів через \`PropertyChangeSupport\`: \`addPropertyChangeListener\`, подія \`"precision"\` зі старим і новим значенням.

* \`Calculator\` лише зберігає це число. Застосовує його той, хто друкує результат: \`new ResultFormatter(calc.getPrecision())\` (4.3).
* Початкове значення — \`3\`; від'ємне → \`IllegalArgumentException\`.
* Порядок у \`setPrecision\`: запам'ятати старе значення, змінити поле, викликати \`firePropertyChange("precision", old, precision)\`.
* Якщо нове значення дорівнює старому, події немає: \`PropertyChangeSupport\` перевіряє це сам.
* Це окремий список слухачів: \`listenerCount()\` їх не рахує.

**Матеріал:** [Події → PropertyChangeSupport](#05-events/sec-4)

### Тести

Напишіть у \`LanguageTest\`:

| Тест | Що перевірити |
| --- | --- |
| \`unsubscribe()\` | усередині \`try (var h = calc.subscribe(l)) { ... }\` \`listenerCount()\` дорівнює 1, після блоку — 0, а наступне обчислення \`l\` не отримує. \`AutoCloseable.close()\` оголошує \`throws Exception\`, тож тестовий метод теж має його оголосити |
| \`failingListener()\` | перший слухач кидає виняток — другий усе одно отримує подію, а \`evaluate\` повертає результат. Те саме для \`onError\`: назовні виходить \`EvalException\`, а не виняток слухача |
| \`precisionEvent()\` | після зміни з \`3\` на \`5\` слухач отримує одну подію: \`getOldValue()\` — \`3\`, \`getNewValue()\` — \`5\`. Повторне \`setPrecision(5)\` нової події не дає |
`
    },
    {
      title: "Етап 4: Ресурси, форматування, Javadoc",
      content: `
### 4.1. HistoryLog — AutoCloseable

Журнал обчислень: \`void write(String input, double result)\` дописує у файл один рядок з часом, виразом і результатом.

* \`HistoryLog(Path file)\` відкриває \`BufferedWriter\` у режимі дозапису.
* Режим дозапису — \`StandardOpenOption.CREATE\` і \`APPEND\`: файл створюється, якщо його немає, а старі рядки зберігаються.
* Формат рядка: \`2025-03-01 12:00:05 | 2 + 2 = 4\` (\`DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")\`, числа — \`Locale.ROOT\`). Цілі числа — без \`.0\`: \`4\`, а не \`4.0\`; дробові — \`0.25\`. Тут підходить \`formatMachine\` з пункту 4.3.
* \`close()\` ідемпотентний; запис після закриття → \`IllegalStateException\`.
* Рядки потрапляють у файл через буфер, тож до \`close()\` файл може бути порожнім.

> **Зверніть увагу:** якщо пишете в журнал зі слухача, \`write\` кидає checked \`IOException\`, а \`onEvaluated\` його не оголошує. Перехопіть його в лямбді й обгорніть в \`UncheckedIOException\`.

**Cleaner як страховка.** Якщо \`HistoryLog\` став недосяжним без \`close()\`, дія очищення друкує в stderr \`HistoryLog was not closed!\`. Як це побудувати:

* \`private static final Cleaner CLEANER = Cleaner.create();\` — один на весь клас;
* стан — \`private static final class State implements Runnable\` з полем \`volatile boolean closed\`. Його \`run()\` друкує попередження, якщо \`closed\` — \`false\`;
* конструктор реєструє дію: \`cleanable = CLEANER.register(this, state)\`;
* \`close()\` спершу ставить \`state.closed = true\`, потім викликає \`cleanable.clean()\` і закриває файл. Якщо переплутати порядок, попередження з'явиться і після звичайного \`close()\`: \`clean()\` сам запускає дію.

> **Пастка:** дія не повинна посилатися на сам \`HistoryLog\`. Лямбда, яка читає поле журналу, або **нестатичний** вкладений клас тримають посилання на нього, тож об'єкт ніколи не стане недосяжним і попередження не з'явиться.

Файл дія очищення **не** закриває: звертатися до інших об'єктів Java з неї не можна (див. лекцію). Вона лише попереджає про помилку.

Як перевірити в \`CalcDemo\`: створіть журнал в **окремому** методі без \`close()\`, а після повернення з нього викличте \`System.gc()\` і \`Thread.sleep(200)\`. У stderr має з'явитися попередження. \`System.gc()\` — лише прохання до JVM, тож за потреби повторіть кілька разів.

**Матеріал:** [Керування ресурсами → Реалізація AutoCloseable](#05-resource-management/sec-2) · [Керування ресурсами → Cleaner: страховка на випадок забутого close](#05-resource-management/sec-3)

### 4.2. Suppressed-винятки

Мета пункту — побачити, що відбувається, коли падають одразу двоє: і код у \`try\`, і \`close()\`. Увесь код цього пункту — у \`LanguageTest\`.

1. Напишіть тестовий ресурс \`FailingResource implements AutoCloseable\`, чий \`close()\` кидає \`IllegalStateException("close failed")\`. Тіло \`try\` у тестах кидає \`IllegalArgumentException("body failed")\`.
2. Тест \`tryWithResources()\`: основний виняток — з тіла, виняток \`close()\` — у \`getSuppressed()\`.
3. Метод \`static void runManually(AutoCloseable r) throws Exception\`: те саме **без** try-with-resources, через \`try/catch/finally\` і \`addSuppressed\`. Тест \`manualEquivalent()\` перевіряє, що результат однаковий.

Обидва тести очікують той самий результат:

| Вираз | Значення |
| --- | --- |
| тип і повідомлення спійманого винятку | \`IllegalArgumentException\`, \`body failed\` |
| \`getSuppressed().length\` | \`1\` |
| \`getSuppressed()[0]\` | \`IllegalStateException\`, \`close failed\` |

> **Пастка:** просте \`finally { r.close(); }\` губить основний виняток: назовні вилетить \`close failed\`, а про \`body failed\` ніхто не дізнається. Тому в \`catch\` запам'ятайте основний виняток, а в \`finally\` перехопіть виняток \`close()\` і додайте його через \`addSuppressed\`. Якщо тіло завершилося без помилки, виняток \`close()\` має вилетіти як звичайно.

У \`CalcDemo\` надрукуйте загальний час роботи у блоці \`finally\`: так він з'явиться, навіть якщо програма впаде з винятком.

**Матеріал:** [Керування ресурсами → Як компілятор розгортає try-with-resources](#05-resource-management/sec-1-h0) · [Винятки → Корисні методи Throwable](#05-exceptions/sec-7)

### 4.3. ResultFormatter

\`new ResultFormatter(int precision)\` форматує результати для людини й для машини; \`precision\` — найбільша кількість знаків після коми.

| Виклик (\`precision\` = 3) | Через | Результат |
| --- | --- | --- |
| \`format(1234567.891, en-US)\` | \`NumberFormat.getInstance(locale)\` | \`1,234,567.891\` |
| \`format(1234567.891, de-DE)\` | те саме | \`1.234.567,891\` |
| \`format(1234567.891, uk-UA)\` | те саме | \`1 234 567,891\` |
| \`formatMachine(1234567.891)\` | \`Locale.ROOT\`, без групування | \`1234567.891\` |
| \`formatMachine(4.0)\` | те саме | \`4\` |
| \`withApostrophes(1234567.891)\` | \`DecimalFormat("#,##0.00")\` з роздільником груп \`'\` | \`1'234'567.89\` |
| \`scientific(1234567.891)\` | \`DecimalFormat("0.###E0")\` | \`1.235E6\` |
| \`percent(0.12, en-US)\` | \`getPercentInstance(locale)\` | \`12%\` |

* \`precision\` діє лише на \`format\` і \`formatMachine\` — через \`setMaximumFractionDigits(precision)\`. В інших методів кількість знаків задає шаблон.
* \`percent\` сам множить на 100: передавайте \`0.12\`, а не \`12\`.
* Роздільник \`'\` задається не в шаблоні, а через \`DecimalFormatSymbols\`: \`setGroupingSeparator\`. У шаблоні апостроф означає «текст як є».

> **Пастка:** \`new DecimalFormat("0.###E0")\` без символів бере локаль комп'ютера. На українській системі вийде \`1,235Е6\`: з комою і навіть з **кириличною** «Е». Завжди передавайте другим аргументом \`DecimalFormatSymbols.getInstance(Locale.ROOT)\`.

Тест \`ukrainianGroupingSeparator()\` у \`LanguageTest\`: роздільник груп для uk-UA — **не** звичайний пробіл (код 32), а нерозривний (код 160). Перевірте \`DecimalFormatSymbols.getInstance(Locale.forLanguageTag("uk-UA")).getGroupingSeparator()\`. Саме тому \`assertEquals("1 234 567,891", ...)\` зі звичайними пробілами падає, хоча на екрані рядки однакові.

**Матеріал:** [Форматування чисел: NumberFormat](#05-formatting/sec-2) · [Форматування → Власні шаблони: DecimalFormat](#05-formatting/sec-2-h0) · [Форматування → Змінені символи локалі](#05-formatting/sec-2-h1)

### 4.4. Formattable

\`Num implements Formattable\`:

| Виклик | Результат |
| --- | --- |
| \`String.format("%s", num)\` | \`3.5\` |
| \`String.format("%#s", num)\` (прапорець ALTERNATE) | \`Num[3.5]\` |
| \`String.format("[%-8s]", num)\` | \`[3.5     ]\` |
| \`String.format("[%8s]", num)\` | \`[     3.5]\` |

Тут \`num\` — це \`new Num(3.5)\`. Усе робить метод \`formatTo(Formatter formatter, int flags, int width, int precision)\`:

* текст числа — такий самий, як у \`Printer\`: \`3.5\`, а для цілих — \`3\`;
* прапорці перевіряйте побітово: \`(flags & FormattableFlags.ALTERNATE) != 0\` — додати \`Num[...]\`, \`LEFT_JUSTIFY\` — вирівняти ліворуч;
* \`width\` дорівнює \`-1\`, якщо ширину не задано; інакше доповніть текст пробілами до цієї ширини;
* \`precision\` можна ігнорувати.

> **Пастка:** не викликайте всередині \`formatTo\` форматування самого об'єкта (\`formatter.format("%s", this)\`): воно знову викличе \`formatTo\`, і ви отримаєте \`StackOverflowError\`. Форматуйте готовий \`String\`.

\`toString()\` не змінюється: \`"" + num\` і далі дає \`Num[value=3.5]\`.

**Матеріал:** [Форматування → Власні типи: інтерфейс Formattable](#05-formatting/sec-3)

### 4.5. Дата і час

У \`CalcDemo\` надрукуйте одну дату, \`LocalDateTime.of(2025, 3, 1, 12, 0, 5)\`, чотирма способами:

| Форматер | uk-UA | en-US |
| --- | --- | --- |
| \`ofLocalizedDateTime(FormatStyle.MEDIUM)\` | \`1 бер. 2025 р., 12:00:05\` | \`Mar 1, 2025, 12:00:05 PM\` |
| \`ofPattern("EEEE, d MMMM yyyy", locale)\` | \`субота, 1 березня 2025\` | \`Saturday, 1 March 2025\` |

* Для \`ofLocalizedDateTime\` локаль задайте через \`withLocale(locale)\`. Без неї береться локаль комп'ютера, і обидва рядки будуть однаковими.
* Вивід першого форматера може трохи відрізнятися в різних версіях JDK, а перед \`PM\` і \`р.\` стоїть нерозривний пробіл. Тому порівнювати такі рядки в тестах не варто.

**Матеріал:** [Форматування → Стандартні формати](#05-formatting/sec-4-h0) · [Форматування → Власні шаблони](#05-formatting/sec-4-h1)

### 4.6. Javadoc

* Усі публічні типи і методи: \`@param\`, \`@return\`, \`@throws\`, \`{@code ...}\`, \`{@link Expr}\`, \`@see\`, приклад через \`{@snippet : ...}\`, спецсимволи \`&lt;\` і \`&amp;\`.
* Перевизначені методи — \`{@inheritDoc}\` і одне речення про те, що робить саме ваша реалізація: \`Num.formatTo\`, \`HistoryLog.close\`, \`Calculator.close\`.
* \`package-info.java\` для кожного з семи пакетів: \`pl.mini.calc\`, \`expr\`, \`eval\`, \`parse\`, \`events\`, \`io\`, \`format\`. У файлі — Javadoc-коментар і **після** нього рядок \`package ...;\`.
* Генерація: \`./mvnw javadoc:javadoc\` (результат — \`target/reports/apidocs/index.html\`) або \`javadoc -Xdoclint:all -Xmaxwarns 1000 -d docs -sourcepath src/main/java -subpackages pl.mini.calc\` — **без попереджень**. Попередження з \`CalcChecks\` не рахуються.

Звідки беруться попередження, які легко не помітити:

| Попередження | Що зробити |
| --- | --- |
| \`no @param for left\` у record | компоненти record описують тегами \`@param\` у коментарі **самого record** |
| \`no comment\` на рядку \`public Bin {\` | компактному конструктору потрібен власний коментар |
| \`no comment\` на \`ADD("+", 1)\` | коментар потрібен кожній константі enum |
| \`use of default constructor\` | у класі немає явного конструктора: напишіть його з коментарем, а в класах лише зі статичними методами зробіть \`private\` |
| \`no comment\` на \`private final int position\` | винятки серіалізуються, тож навіть приватне поле \`ParseException\` потребує коментаря |

Додавати Javadoc у надані \`ParseException\`, \`EvaluationEvent\` і \`EvaluationListener\` можна й потрібно; код у них не змінюйте.

* Бонус (JDK 23+): перепишіть документацію одного класу Markdown-коментарями \`///\`.

Закомітьте (без згенерованого \`docs/\`), позначте тегом \`lab17\` і запуште.

**Матеріал:** [Javadoc → Блокові теги](#05-javadoc/sec-1) · [Javadoc → Вбудовані теги](#05-javadoc/sec-2) · [Javadoc → Успадкування документації](#05-javadoc/sec-5) · [Javadoc → Документація пакетів і модулів](#05-javadoc/sec-7) · [Javadoc → Генерування документації](#05-javadoc/sec-8)
`
    }
  ]
};
