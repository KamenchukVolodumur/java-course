export const lab13 = {
  id: "Lab13",
  title: "Лабораторна 13: Платформа Java зсередини — javac, байт-код, JIT і консольний список покупок",
  description: "Компіляція і запуск без IDE (javac, java, запуск одного файлу), читання байт-коду через javap, спостереження за роботою JIT-компілятора, стандартні потоки введення-виведення і перенаправлення, а також консольний застосунок «список покупок» на String і ArrayList.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 01.1 «Вступ» · **Час:** 3 год · **Бали:** 10

Ця лабораторна — практичне продовження вступної лекції. Ви побачите, що відбувається між натисканням ▶ в IDE і появою тексту в консолі: що створює \`javac\`, що виконує JVM і як JIT пришвидшує «гарячий» код. Друга половина — повноцінна консольна програма зі стандартним введенням і виведенням.

\`\`\`text
lab13/
├── NOTES.md                       ← відповіді на питання етапів 1–2
├── Hello.java
├── Bench.java
└── src/pl/mini/shop/
    └── ShoppingList.java          ← main і вкладений record Item
\`\`\`

### Правила

* JDK **21** або новіший. Етапи 1–2 виконуються **лише в терміналі**, без IDE.
* Відповіді на питання з позначкою ❓ записуйте в \`NOTES.md\` — вони оцінюються разом із кодом.
* Після кожного етапу — коміт.

> [!CAUTION]
> На етапах 3–4 дозволено лише \`String\`, \`StringBuilder\`, \`ArrayList\`, \`Scanner\`/\`BufferedReader\` і цикли. Без Stream API, без \`Map\` і без сторонніх бібліотек.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
### Від вихідного коду до виконання

\`\`\`text
Hello.java --javac--> Hello.class (байт-код) --java--> JVM: інтерпретатор → C1 → C2 (JIT) → машинний код
\`\`\`

* \`javac -d out Hello.java\` — компілює в каталог \`out\`.
* \`java -cp out Hello аргументи\` — запускає клас із \`main\`.
* \`java Hello.java аргументи\` — компілює в пам'ять і одразу запускає (зручно для скриптів).
* \`javap -c -p out/Hello.class\` — дизасемблює байт-код.

### Стандартні потоки

\`\`\`java
Scanner in = new Scanner(System.in);         // stdin
System.out.println("результат");             // stdout
System.err.println("помилка");               // stderr — окремий потік
System.exit(1);                              // код завершення для shell
\`\`\`

\`\`\`bash
java Prog < input.txt > out.txt 2> err.txt   # перенаправлення всіх трьох потоків
java Prog < input.txt | sort                 # stdout іде в конвеєр, stderr — на екран
\`\`\`

### String і ArrayList

\`\`\`java
String line = "  add  Milk 2 ";
String[] parts = line.strip().split("\\\\s+", 3);   // ["add", "Milk", "2"]
parts[0].equalsIgnoreCase("ADD");                 // true
List<Item> items = new ArrayList<>();
items.add(new Item("Milk", 2));
items.removeIf(i -> i.name().equalsIgnoreCase("milk"));
\`\`\`
`
    },
    {
      title: "Етап 1: Компіляція і байт-код (2 б.)",
      content: `
Створіть \`Hello.java\`:

\`\`\`java
public class Hello {
    static int sum(int a, int b) { return a + b; }

    static String greet(String name, int n) { return "Hi, " + name + " #" + n; }

    public static void main(String[] args) {
        String who = args.length > 0 ? args[0] : "world";
        System.out.println(greet(who, sum(2, 3)));
    }
}
\`\`\`

1. Скомпілюйте в каталог \`out\` і запустіть з аргументом і без нього. Запустіть також через \`java Hello.java Ann\` — без явного \`javac\`.
2. Перевірте, яку версію class-файлу створив компілятор: \`javap -v out/Hello.class | findstr major\` (Windows) або \`grep major\` (Linux/macOS). Скомпілюйте ще раз з \`--release 17\` і порівняйте.
3. Дизасемблюйте \`javap -c -p out/Hello.class\`.

❓ Дайте відповіді в \`NOTES.md\`:

* Які інструкції байт-коду реалізують \`sum\`? Що означає префікс \`i\` в \`iload\`/\`iadd\`/\`ireturn\`?
* Як скомпільовано конкатенацію в \`greet\`? Знайдіть \`invokedynamic\` і \`makeConcatWithConstants\` і поясніть одним реченням, чому це краще за ланцюжок \`StringBuilder.append\`.
* Яке значення \`major version\` для JDK 21 і для \`--release 17\`? Що станеться, якщо class-файл від JDK 21 запустити на JRE 17?
* Чому \`java Hello.java\` не створює файлів \`.class\` на диску?
`
    },
    {
      title: "Етап 2: JIT у дії (2 б.)",
      content: `
Напишіть \`Bench.java\`, який 15 разів поспіль вимірює час одного «раунду» роботи:

\`\`\`java
static long work() {
    long acc = 0;
    for (int i = 0; i < 20_000_000; i++) acc += (long) i * i % 7;
    return acc;
}
\`\`\`

Кожен раунд друкує номер, результат і час у мілісекундах (\`System.nanoTime()\`), наприклад \`round 3: acc=60000006 time=21 ms\`.

Запустіть програму трьома способами і занесіть часи раундів 1, 2, 5 і 15 у таблицю в \`NOTES.md\`:

| Режим | Команда |
| --- | --- |
| звичайний | \`java Bench.java\` |
| лише інтерпретатор | \`java -Xint Bench.java\` |
| журнал компіляції | \`java -XX:+PrintCompilation Bench.java\` |

❓ Поясніть:

* Чому перший раунд у звичайному режимі повільніший за наступні?
* У скільки разів \`-Xint\` повільніший за звичайний режим на 15-му раунді?
* Знайдіть у виводі \`-XX:+PrintCompilation\` рядки з \`Bench::work\`. Що означають рівні компіляції (стовпець з числами 1–4) і символ \`%\` (OSR)?

> [!TIP]
> Результат \`acc\` обов'язково друкуйте. Якщо результат ніде не використовується, JIT має право викинути обчислення повністю — і вимір стане безглуздим.
`
    },
    {
      title: "Етап 3: Список покупок — команди (3 б.)",
      content: `
Створіть клас \`ShoppingList\` з вкладеним record \`Item(String name, int quantity)\` (в одному файлі, щоб працював запуск \`java ShoppingList.java\`). Метод \`main\` читає команди з **stdin** рядок за рядком, доки не прийде \`quit\` або не закінчиться введення.

| Команда | Дія | Вивід у stdout |
| --- | --- | --- |
| \`add <назва> [кількість]\` | додати товар (кількість за замовчуванням 1); якщо товар уже є (без урахування регістру) — збільшити кількість | \`added Milk x2\` |
| \`remove <назва>\` | видалити товар | \`removed Milk\` |
| \`list\` | усі товари в порядку додавання | \`1. Milk x2\` … |
| \`total\` | кількість позицій і сума одиниць | \`items=2 units=5\` |
| \`quit\` | завершити | \`bye\` |

Вимоги:

* Порожні рядки і рядки з самих пробілів ігноруються (\`isBlank\`). Зайві пробіли між словами не заважають (\`strip\`, \`split("\\\\s+")\`).
* Назва команди не залежить від регістру: \`ADD\`, \`Add\`, \`add\`.
* Назва товару зберігається так, як її вперше ввели, але порівнюється без урахування регістру.
* Помилки (невідома команда, нечислова або недодатна кількість, видалення відсутнього товару) друкуються в **stderr** у форматі \`error: <опис>\` і не зупиняють програму. Для кількості використайте \`Integer.parseInt\` і перехоплення \`NumberFormatException\`.
* Оскільки \`Item\` — record (незмінний), «збільшити кількість» означає замінити елемент: \`items.set(i, new Item(...))\`.

### Перевірка

Вміст \`input.txt\`:

\`\`\`text
add Milk 2
add bread
ADD milk 3

list
remove Butter
add Eggs zero
total
quit
\`\`\`

\`\`\`bash
java src/pl/mini/shop/ShoppingList.java < input.txt
\`\`\`

Очікуваний stdout:

\`\`\`text
added Milk x2
added bread x1
added Milk x3
1. Milk x5
2. bread x1
items=2 units=6
bye
\`\`\`

Очікуваний stderr:

\`\`\`text
error: no such item: Butter
error: bad quantity: zero
\`\`\`
`
    },
    {
      title: "Етап 4: Пошук, сортування, скасування і коди завершення (3 б.)",
      content: `
Додайте команди:

| Команда | Дія | Вивід |
| --- | --- | --- |
| \`find <префікс>\` | товари, назва яких починається з префікса (без урахування регістру) | як \`list\`, або \`nothing found\` |
| \`sort\` | впорядкувати список за назвою без урахування регістру | \`sorted\` |
| \`undo\` | скасувати останню успішну \`add\` або \`remove\` | \`undone: add Milk\` |
| \`export\` | надрукувати список одним рядком через кому | \`Milk(5), bread(1)\` |

Вимоги:

* \`undo\` зберігає історію дій у \`ArrayList\` знімків (копій списку: \`new ArrayList<>(items)\`) — достатньо для невеликих списків. Повторні \`undo\` відкочують усе глибше; на порожній історії — \`error: nothing to undo\`.
* Для \`sort\` використайте \`items.sort(...)\` з \`Comparator.comparing(Item::name, String.CASE_INSENSITIVE_ORDER)\`.
* \`export\` будуйте через \`StringBuilder\` (або \`String.join\`), без коми в кінці.
* Програма завершується з кодом **0**, якщо не було жодної помилки, і з кодом **2**, якщо була хоча б одна (\`System.exit\`). Код перевірте: \`echo $?\` (bash) або \`echo %ERRORLEVEL%\` (cmd).
* Якщо програму запущено з аргументом \`--quiet\`, рядки \`added …\`/\`removed …\` не друкуються (решта виводу без змін).

### Перевірка

\`\`\`bash
java src/pl/mini/shop/ShoppingList.java --quiet < input2.txt | sort      # input2.txt — ваш, з усіма командами і хоча б однією помилкою
\`\`\`

❓ У \`NOTES.md\` поясніть, чому повідомлення про помилки потрапляють на екран, а не в \`sort\`, і який код завершення повертає весь конвеєр (\`ShoppingList\` чи \`sort\`).

Закомітьте, позначте тегом \`lab13\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Що виконує JVM, коли ви запускаєте java -cp out Hello?",
      options: [
        "Вихідний код Hello.java",
        "Байт-код із файлу Hello.class: спочатку інтерпретує його, а «гарячі» методи компілює JIT у машинний код",
        "Машинний код, створений javac",
        "Скрипт, який javac згенерував для поточної ОС"
      ],
      answer: 1,
      explanation: "javac створює платформонезалежний байт-код; JVM інтерпретує його й поступово компілює часто виконуваний код компіляторами C1/C2."
    },
    {
      question: "Чому в Bench обов'язково треба друкувати результат обчислення?",
      options: [
        "Інакше програма не скомпілюється",
        "Інакше JIT може визнати обчислення непотрібним і видалити його, і ми виміряємо порожній цикл",
        "Щоб прогріти System.out",
        "Це вимога -XX:+PrintCompilation"
      ],
      answer: 1,
      explanation: "Оптимізатор має право прибрати код без спостережуваних наслідків (dead code elimination)."
    },
    {
      question: "Програму запущено як java Prog < in.txt | sort. Куди потраплять рядки, надруковані через System.err?",
      options: [
        "У sort разом зі stdout",
        "У файл in.txt",
        "На екран терміналу: конвеєр перенаправляє лише stdout",
        "Нікуди: stderr вимикається при перенаправленні"
      ],
      answer: 2,
      explanation: "stdout і stderr — окремі потоки; | з'єднує лише stdout з stdin наступної програми."
    }
  ]
};
