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
├── Hello.java
├── ClassVersion.java              ← етап 1
├── CountOps.java                  ← етап 1
├── build.sh                       ← етап 1
├── Bench.java                     ← етап 2
├── bench.sh                       ← етап 2
├── run.sh                         ← етап 4
└── src/pl/mini/shop/
    └── ShoppingList.java          ← main і вкладений record Item
\`\`\`

### Правила

* JDK **21** або новіший. Етапи 1–2 виконуються **лише в терміналі**, без IDE.
* Скрипти \`*.sh\` пишіть для bash (на Windows — Git Bash).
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

| Команда | Що робить |
| --- | --- |
| \`javac -d out Hello.java\` | компілює в каталог \`out\` |
| \`java -cp out Hello аргументи\` | запускає клас із \`main\` |
| \`java Hello.java аргументи\` | компілює в пам'ять і одразу запускає |
| \`javap -c -p out/Hello.class\` | дизасемблює байт-код |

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
echo "\${PIPESTATUS[0]}"                      # код виходу першої команди конвеєра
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
### 1.1. Перший запуск

Візьміть \`Hello.java\`:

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

1. Скомпілюйте в каталог \`out\` і запустіть з аргументом \`Ann\` і без аргументів.
2. Запустіть \`java Hello.java Ann\` — без явного \`javac\`.

### 1.2. ClassVersion — версія class-файлу

Напишіть \`ClassVersion.java\`: програма отримує шлях до файлу і друкує версію class-файлу.

* Відкрийте файл через \`DataInputStream\` і прочитайте \`readInt()\` (magic), \`readUnsignedShort()\` (minor), \`readUnsignedShort()\` (major).
* Якщо magic не \`0xCAFEBABE\` — \`error: not a class file\` у stderr і код виходу \`1\`.
* Версія Java = \`major - 44\`.

| Команда | Вивід |
| --- | --- |
| \`java ClassVersion.java out/Hello.class\` | \`major=65 (Java 21)\` |
| те саме після \`javac --release 17 -d out Hello.java\` | \`major=61 (Java 17)\` |
| \`java ClassVersion.java Hello.java\` | \`error: not a class file\`, код \`1\` |

### 1.3. CountOps — статистика інструкцій

Напишіть \`CountOps.java\`, який читає вивід \`javap -c\` зі **stdin** і рахує, скільки разів трапилась кожна інструкція.

* Рядок інструкції має вигляд \`   4: invokedynamic #7, 0\`. Назва — перше слово після \`N:\`.
* Решту рядків пропускайте.
* Друкуйте \`<інструкція> <кількість>\`, від найчастішої до найрідшої; за однакової кількості — за алфавітом.

\`\`\`bash
javap -c -p out/Hello.class | java CountOps.java
\`\`\`

У виводі обов'язково мають бути рядки \`iadd 1\` (метод \`sum\`) та \`invokedynamic 1\` (конкатенація в \`greet\`).

### 1.4. build.sh

Зберіть усі кроки в скрипт \`build.sh\`:

1. видалити й заново створити \`out/\`;
2. скомпілювати \`Hello.java\` у \`out/\`;
3. запустити \`Hello Ann\`;
4. надрукувати версію через \`ClassVersion\`;
5. зберегти \`javap -c -p\` у \`out/Hello.bytecode.txt\` і надрукувати статистику \`CountOps\` по ньому.

Скрипт має зупинятися на першій помилці (\`set -e\`).
`
    },
    {
      title: "Етап 2: JIT у дії (2 б.)",
      content: `
### 2.1. Bench

Напишіть \`Bench.java\`, який вимірює час одного «раунду» роботи:

\`\`\`java
static long work() {
    long acc = 0;
    for (int i = 0; i < 20_000_000; i++) acc += (long) i * i % 7;
    return acc;
}
\`\`\`

* Кількість раундів — з першого аргументу, за замовчуванням \`15\`.
* Кожен раунд друкує номер, результат і час (\`System.nanoTime()\`):

\`\`\`text
round 3: acc=60000006 time=21 ms
\`\`\`

* Після всіх раундів — підсумковий рядок, де \`speedup\` = перший раунд / найкращий:

\`\`\`text
summary: first=180 ms best=20 ms speedup=x9.0
\`\`\`

> [!TIP]
> Результат \`acc\` обов'язково друкуйте. Якщо результат ніде не використовується, JIT має право викинути обчислення повністю — і вимір стане безглуздим.

### 2.2. bench.sh — порівняння режимів

Напишіть \`bench.sh\`, який запускає \`Bench\` у трьох режимах і друкує лише потрібне:

| Режим | Команда | Що надрукувати |
| --- | --- | --- |
| звичайний | \`java Bench.java\` | рядок \`summary\` з префіксом \`[jit]\` |
| лише інтерпретатор | \`java -Xint Bench.java 3\` | рядок \`summary\` з префіксом \`[int]\` |
| журнал компіляції | \`java -XX:+PrintCompilation Bench.java\` | лише рядки з \`Bench::work\`, збережені в \`jit.log\`; на екран — їхня кількість |

Очікуваний вигляд (числа будуть інші):

\`\`\`text
[jit] summary: first=180 ms best=20 ms speedup=x9.0
[int] summary: first=950 ms best=940 ms speedup=x1.0
jit.log: 6 lines with Bench::work
\`\`\`

Режим \`-Xint\` не прискорюється — переконайтеся, що \`speedup\` близький до \`x1.0\`.
`
    },
    {
      title: "Етап 3: Список покупок — команди (3 б.)",
      content: `
Створіть клас \`ShoppingList\` з вкладеним record \`Item(String name, int quantity)\` в одному файлі, щоб працював запуск \`java ShoppingList.java\`. Метод \`main\` читає команди з **stdin** рядок за рядком, доки не прийде \`quit\` або не закінчиться введення.

### Команди

| Команда | Дія | Вивід у stdout |
| --- | --- | --- |
| \`add <назва> [кількість]\` | додати товар (кількість за замовчуванням 1); якщо товар уже є — збільшити кількість | \`added Milk x2\` |
| \`remove <назва>\` | видалити товар | \`removed Milk\` |
| \`list\` | усі товари в порядку додавання | \`1. Milk x2\` … |
| \`total\` | кількість позицій і сума одиниць | \`items=2 units=5\` |
| \`quit\` | завершити | \`bye\` |

### Розбір введення

* Порожні рядки і рядки з самих пробілів ігноруються (\`isBlank\`).
* Зайві пробіли між словами не заважають (\`strip\`, \`split("\\\\s+")\`).
* Назва команди не залежить від регістру: \`ADD\`, \`Add\`, \`add\`.
* Назва товару зберігається так, як її вперше ввели, але порівнюється без урахування регістру.

### Помилки

* Друкуються в **stderr** у форматі \`error: <опис>\` і не зупиняють програму.
* Випадки: невідома команда, нечислова або недодатна кількість, видалення відсутнього товару.
* Кількість — через \`Integer.parseInt\` з перехопленням \`NumberFormatException\`.

> [!TIP]
> \`Item\` — record, тобто незмінний. «Збільшити кількість» означає замінити елемент: \`items.set(i, new Item(...))\`.

### Перевірка

\`input.txt\`:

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

| stdout | stderr |
| --- | --- |
| \`added Milk x2\` | \`error: no such item: Butter\` |
| \`added bread x1\` | \`error: bad quantity: zero\` |
| \`added Milk x3\` | |
| \`1. Milk x5\` | |
| \`2. bread x1\` | |
| \`items=2 units=6\` | |
| \`bye\` | |
`
    },
    {
      title: "Етап 4: Пошук, сортування, скасування і коди завершення (3 б.)",
      content: `
### 4.1. Нові команди

| Команда | Дія | Вивід |
| --- | --- | --- |
| \`find <префікс>\` | товари, назва яких починається з префікса (без урахування регістру) | як \`list\`, або \`nothing found\` |
| \`sort\` | впорядкувати список за назвою без урахування регістру | \`sorted\` |
| \`undo\` | скасувати останню успішну \`add\` або \`remove\` | \`undone: add Milk\` |
| \`export\` | надрукувати список одним рядком через кому | \`Milk(5), bread(1)\` |

Підказки до реалізації:

* **undo** — історія у \`ArrayList\` знімків (копій списку: \`new ArrayList<>(items)\`). Повторні \`undo\` відкочують усе глибше; на порожній історії — \`error: nothing to undo\`.
* **sort** — \`items.sort(Comparator.comparing(Item::name, String.CASE_INSENSITIVE_ORDER))\`.
* **export** — через \`StringBuilder\` або \`String.join\`, без коми в кінці.

### 4.2. Код завершення і --quiet

* Код виходу **0**, якщо не було жодної помилки, і **2**, якщо була хоча б одна (\`System.exit\`).
* З аргументом \`--quiet\` рядки \`added …\`/\`removed …\` не друкуються; решта виводу без змін.

### 4.3. run.sh — конвеєр

Складіть власний \`input2.txt\` з усіма командами і хоча б однією помилкою. Напишіть \`run.sh\`, який:

1. запускає \`ShoppingList --quiet < input2.txt | sort\`;
2. перенаправляє stderr програми у файл \`errors.log\`;
3. друкує код виходу саме \`ShoppingList\` (а не \`sort\`) через \`\${PIPESTATUS[0]}\`;
4. друкує кількість рядків у \`errors.log\`.

\`\`\`text
... відсортований stdout ...
ShoppingList exit code: 2
errors: 1
\`\`\`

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
