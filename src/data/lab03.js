export const lab03 = {
  id: "Lab03",
  title: "Лабораторна 03: Класи, наслідування та інкапсуляція — бібліотека матриць",
  description: "Абстрактний клас Matrix і дві реалізації: щільна (масив) і розріджена (Map лише ненульових елементів). Інваріанти й винятки, equals/hashCode/toString, шаблонний метод getInstance, операції без перевантаження операторів і ітераційне обчислення псевдооберненої матриці.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 03.5 «Клас Object», 04.1 «Класи», 04.2 «Наслідування», 04.4 «Модифікатори доступу» · **Час:** 3 год

Ви напишете невелику бібліотеку операцій над матрицями. Головна ідея — **спільна логіка в абстрактному класі**, а спосіб зберігання даних — у підкласах.

\`\`\`text
src/main/java/pl/mini/matrix/
├── Matrix.java              (abstract)
├── DenseMatrix.java
├── SparseMatrix.java
├── MatrixAlgorithms.java
└── Main.java                (наданий нижче)
\`\`\`

### Правила

* У \`Main.java\` розкоментовуйте блок \`STAGE N\` після завершення етапу N. Вивід має **точно** збігатися з очікуваним.
* Поля класів — \`private\` або \`protected\` (лише якщо підкласу справді потрібен доступ).
* Числа — тип \`double\`.

> [!CAUTION]
> Заборонено використовувати зовнішні бібліотеки лінійної алгебри. У базовому класі \`Matrix\` заборонено використовувати \`instanceof\`, приведення до \`DenseMatrix\`/\`SparseMatrix\` і будь-які звертання до конкретних підкласів: це і є суть завдання.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
### Абстрактний клас із шаблонним методом

\`\`\`java
public abstract class Shape {
    public abstract double area();                    // реалізують підкласи

    public final String describe() {                  // спільна логіка, яка спирається на абстракцію
        return "%s з площею %.2f".formatted(getClass().getSimpleName(), area());
    }
}
\`\`\`

### Виняток замість «тихої» помилки

\`\`\`java
public double get(int r, int c) {
    checkIndex(r, c);                                // IndexOutOfBoundsException
    return data[r][c];
}

protected final void checkIndex(int r, int c) {
    if (r < 0 || r >= rows || c < 0 || c >= cols)
        throw new IndexOutOfBoundsException("індекс (%d, %d) поза матрицею %dx%d".formatted(r, c, rows, cols));
}
\`\`\`

### Ключ складеної мапи — record

\`\`\`java
private record Cell(int row, int col) { }            // equals і hashCode генеруються автоматично
private final Map<Cell, Double> values = new HashMap<>();
\`\`\`

### Форматування незалежно від локалі

\`\`\`java
String.format(Locale.ROOT, "%.2f", 3.14159);   // "3.14"; у pl_PL без Locale.ROOT було б "3,14"
\`\`\`

### equals між різними підкласами

Матриці рівні, якщо рівні розміри і всі елементи, **незалежно від способу зберігання**. Тому \`equals\` реалізуємо в \`Matrix\` через \`get\`, а не через \`getClass()\`. А \`hashCode\` має бути узгоджений: рівні матриці дають рівний хеш, тож він теж має залежати лише від значень.
`
    },
    {
      title: "Очікуваний вивід",
      content: `
Так має виглядати вивід \`Main\` зі стартового проєкту, коли розкоментовано всі етапи:

\`\`\`text
[1.00, 0.00, 2.00]
[0.00, 3.00, 0.00]
2x3, nonzero=3
OK: розміри мають бути додатними: 0x2
OK: індекс (2, 0) поза матрицею 2x3
[1.00, 0.00]
[0.00, 3.00]
[2.00, 0.00]
norm=3.7417
true true
[1.00, 0.00, 0.00]
[0.00, 1.00, 0.00]
[0.00, 0.00, 1.00]
OK: identity: матриця 2x3 не квадратна
[1.00, 3.00]
[4.00, 4.00]
[2.00, 1.00]
[4.00, 3.00]
SparseMatrix
[0.50, 1.00]
[1.50, 2.00]
OK: multiply: 2x3 * 2x2
[0.60, -0.70]
[-0.20, 0.40]
true
\`\`\`
`
    },
    {
      title: "Етап 1: Ієрархія класів",
      content: `
### Matrix (abstract)

* \`private final int rows, cols\`; конструктор \`protected Matrix(int rows, int cols)\`. Якщо розмір ≤ 0 → \`IllegalArgumentException("розміри мають бути додатними: RxC")\`.
* \`public int getRows()\`, \`public int getColumns()\`.
* \`public abstract double get(int row, int col)\` і \`public abstract void set(int row, int col, double value)\` — у Java немає індексаторів, тож доступ до елементів іде через методи.
* \`protected final void checkIndex(int row, int col)\` — \`IndexOutOfBoundsException("індекс (r, c) поза матрицею RxC")\`. Обидві реалізації **мусять** його викликати.
* \`toString()\`: кожен рядок — \`[a, b, c]\`, числа у форматі \`%.2f\` з \`Locale.ROOT\`, рядки розділені \`\\n\`, без переносу в кінці. Використайте \`StringBuilder\`.

📖 **Матеріал:** [Наслідування → Абстрактні класи](#04-inheritance/sec-3) · [Модифікатори доступу → Рівні доступу](#04-access-modifiers/sec-0) · [Винятки → Кидання винятків](#05-exceptions/sec-3)

### DenseMatrix

Зберігає всі елементи в \`double[][]\`. Нова матриця заповнена нулями.

📖 **Матеріал:** [Класи → Конструктори](#04-classes/sec-3) · [Масиви → Багатовимірні масиви](#03-arrays/sec-3)

### SparseMatrix

Зберігає **лише ненульові** елементи в \`Map<Cell, Double>\`, де \`Cell\` — приватний вкладений record. Такий спосіб економить пам'ять, коли більшість елементів нульові.

* \`set(r, c, 0.0)\` має **видаляти** запис з мапи, а не зберігати нуль.
* \`public int nonZeroCount()\` — кількість збережених елементів.
* \`get\` для відсутнього ключа повертає \`0.0\` (\`getOrDefault\`).

> [!TIP]
> Чому \`Cell\` — record, а не рядок \`"r,c"\`? Рядок довелося б щоразу будувати й розбирати, а record дає правильні \`equals\`/\`hashCode\` безкоштовно і зберігає типи.

📖 **Матеріал:** [Колекції → Мапи: Map і HashMap](#06-collections/sec-3) · [Колекції → Вимоги до ключів](#06-collections/sec-3-h1) · [Об'єкти-значення → Records](#04-value-semantics/sec-1)
`
    },
    {
      title: "Етап 2: Перетворення, норма, рівність",
      content: `
Додайте до \`Matrix\` абстрактні методи і реалізуйте їх у підкласах:

* \`void identity()\` — перетворює **цю** матрицю на одиничну. Неквадратна → \`IllegalStateException("identity: матриця RxC не квадратна")\`.
* \`Matrix transpose()\` — **нова** матриця того самого типу.
* \`double norm()\` — норма Фробеніуса: \`√(Σ aᵢⱼ²)\`.

> [!IMPORTANT]
> У \`SparseMatrix\` методи \`norm()\` і \`transpose()\` мають працювати за **O(K)**, де K — кількість ненульових елементів, а не за O(rows·cols). Обходьте \`values.entrySet()\`, а не всі індекси.

📖 **Матеріал:** [Наслідування → Віртуальні методи](#04-inheritance/sec-2) · [Наслідування → Поліморфізм](#04-inheritance/sec-1)

### equals і hashCode — у Matrix, спільні для обох типів

* \`equals\`: той самий розмір і \`get(i, j)\` рівні для всіх i, j (порівняння через \`Double.compare(x, y) == 0\`).
* \`hashCode\`: має залежати лише від розмірів і **ненульових** значень з їх позиціями. Наприклад, сума \`31 * (i * cols + j) ^ Double.hashCode(v)\` по ненульових елементах плюс розміри. Інакше щільна і розріджена версії тієї самої матриці дадуть різні хеші.

> [!WARNING]
> Перевірте контракт: \`d.equals(s)\` і \`s.equals(d)\` мають давати однаковий результат (симетричність), а рівні об'єкти — однаковий \`hashCode\`.

📖 **Матеріал:** [Клас Object → equals і hashCode](#03-object/sec-4) · [Клас Object → getClass і літерал класу](#03-object/sec-5)
`
    },
    {
      title: "Етап 3: Операції без перевантаження операторів",
      content: `
Написати \`a + b\` для власних типів у Java не можна: перевантаження операторів **немає**, тож використовуємо методи.

Додайте до \`Matrix\`:

\`\`\`java
protected abstract Matrix getInstance(int rows, int cols);   // нова порожня матриця ТОГО Ж типу

public Matrix add(Matrix other);
public Matrix subtract(Matrix other);
public Matrix multiply(Matrix other);
public Matrix scale(double factor);
\`\`\`

* \`add\`, \`subtract\`, \`multiply\` і \`scale\` реалізуються **один раз у Matrix** через \`get\`, \`set\` і \`getInstance\`. Тип результату визначає \`this\`: \`sparse.multiply(dense)\` дає \`SparseMatrix\`.
* Невідповідність розмірів → \`IllegalArgumentException\` з повідомленням \`"add: 2x2 + 3x3"\`, \`"subtract: ..."\` або \`"multiply: 2x3 * 2x2"\`.
* Операції **не змінюють** операндів.

Це патерн **Template Method**: алгоритм множення спільний, а створення результату («яку матрицю зробити») делеговано підкласу.

> [!TIP]
> Додатково: перевизначте \`multiply\` у \`SparseMatrix\` так, щоб він працював лише з ненульовими елементами лівого операнда. Порівняйте час для матриці 2000×2000 з 1% ненульових елементів.

📖 **Матеріал:** [SOLID і патерни проєктування → Поведінкові патерни: Template Method](#14-solid-patterns/sec-12) · [Наслідування → Правила перевизначення](#04-inheritance/sec-2-h0)
`
    },
    {
      title: "Етап 4: Псевдообернена матриця",
      content: `
У класі \`MatrixAlgorithms\` (final, приватний конструктор) реалізуйте:

\`\`\`java
public static Matrix pseudoInverse(Matrix a, int maxIter)
\`\`\`

Ітераційний метод Бен-Ізраеля (Ньютона-Шульца). Похибка **ε = 10⁻⁷**. Тестуємо на квадратних невироджених матрицях.

1. **I** — одинична матриця розміру \`a.getRows()\`. Створіть її через \`a.getInstance(n, n)\`. Метод \`protected\`, але \`MatrixAlgorithms\` лежить у тому самому пакеті, а в Java \`protected\` включає видимість у пакеті (сторінка «Модифікатори доступу»).
2. **α** = 1 / ‖A‖².
3. **A₁** = α · Aᵀ.
4. Для i = 1, …, maxIter:
   * **A₂** = A₁ + A₁ · (I − A · A₁);
   * якщо ‖A₂ − A₁‖ < ε — завершити;
   * **A₁** = A₂.
5. Повернути **A₂**.

Неквадратна матриця → \`IllegalArgumentException\`, \`maxIter <= 0\` → \`IllegalArgumentException\`.

> [!NOTE]
> Метод збігається, бо α < 2/σ²max (‖A‖_F² ≥ σ²max). Біля розв'язку похибка зменшується **квадратично**: для матриці з \`Main\` вистачає ~15 ітерацій.

Закомітьте, позначте тегом \`lab03\` і запуште.

📖 **Матеріал:** [Класи → Статичні члени](#04-classes/sec-5) · [Наслідування → Поліморфізм](#04-inheritance/sec-1)
`
    }
  ]
};
