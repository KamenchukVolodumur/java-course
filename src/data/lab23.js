export const lab23 = {
  id: "Lab23",
  title: "Лабораторна 23: Нативний код — обробка зображень на FFM API",
  description: "MemorySegment і арени (confined, shared, auto, global), межі й потоки доступу, ValueLayout, порядок байтів і переосмислення бітів, сегменти масивів купи; структури з вирівнюванням, об'єднання, масиви структур і вказівники між ними; виклик функцій стандартної бібліотеки C, рядки, зворотні виклики (qsort), errno і критичні виклики; власна бібліотека C з вихідними параметрами й колбеком прогресу, обгортка AutoCloseable, jextract і порівняння з JNI.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви напишете невелику бібліотеку обробки зображень, у якій пікселі живуть у **нативній пам'яті**, а важкі операції виконує код на C, викликаний через Foreign Function & Memory API — без JNI і без жодного рядка C++-клею.

\`\`\`text
lab23/
├── native/
│   ├── imgproc.h
│   └── imgproc.c              ← етап 4
└── src/main/java/pl/mini/img/
    ├── ImgDemo.java
    ├── memory/   Segments, Bits
    ├── layout/   Layouts, Image, Pixel
    ├── libc/     LibC
    └── native_/  ImgProc (обгортка над imgproc)
\`\`\`

### Правила

* JDK **22** або новіший (FFM API фінальний). Запуск з \`--enable-native-access=ALL-UNNAMED\`, щоб не було попереджень.
* Компілятор C: \`gcc\`/\`clang\` (Linux/macOS, MinGW на Windows) або \`cl\` з Visual Studio.
* Жодної \`sun.misc.Unsafe\`. Кожна арена, крім \`global\`, закривається.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
try (Arena arena = Arena.ofConfined()) {
    MemorySegment ints = arena.allocate(ValueLayout.JAVA_INT, 1_000);    // 1000 int, обнулені
    ints.setAtIndex(ValueLayout.JAVA_INT, 0, 42);
}                                                                       // пам'ять звільнено
\`\`\`

\`\`\`java
static final StructLayout PIXEL = MemoryLayout.structLayout(
        JAVA_BYTE.withName("r"), JAVA_BYTE.withName("g"), JAVA_BYTE.withName("b"), JAVA_BYTE.withName("a"));
static final VarHandle R = PIXEL.varHandle(PathElement.groupElement("r"));
\`\`\`

\`\`\`java
Linker linker = Linker.nativeLinker();
MethodHandle strlen = linker.downcallHandle(
        linker.defaultLookup().find("strlen").orElseThrow(),
        FunctionDescriptor.of(JAVA_LONG, ADDRESS));
long n = (long) strlen.invokeExact(arena.allocateFrom("Привіт"));
\`\`\`
`
    },
    {
      title: "Етап 1: Сегменти й арени",
      content: `
Клас \`Segments\` — серія експериментів. Кожен друкує результат; очікувані винятки перехоплюються й друкуються з назвою класу.

### 1.1. Виділення і швидкість

Виділіть 10 млн \`int\` в \`Arena.ofConfined()\`, заповніть \`i * 3\`, порахуйте суму через \`getAtIndex\`. Надрукуйте час поруч із тим самим для \`int[]\`.

**Матеріал:** [Нативна пам'ять → MemorySegment і арени](#11-foreign-memory/sec-1)

### 1.2. Захисти FFM

| Експеримент | Очікуваний виняток |
| --- | --- |
| читання індексу 10 млн | \`IndexOutOfBoundsException\` |
| збережений сегмент після закриття арени | \`IllegalStateException\` |
| читання confined-сегмента з іншого потоку | \`WrongThreadException\` |
| те саме з \`Arena.ofShared()\` | виняток не виникає |
| \`Arena.global().close()\` і \`Arena.ofAuto().close()\` | \`UnsupportedOperationException\` |

**Матеріал:** [Нативна пам'ять → Безпечна мова і нативна пам'ять](#11-foreign-memory/sec-0) · [Нативна пам'ять → MemorySegment і арени](#11-foreign-memory/sec-1)

### 1.3. Зрізи і сегменти купи

* \`asSlice(offset, length)\` — «вікно» без копіювання: зміна через зріз видна в оригіналі.
* \`MemorySegment.ofArray(new int[]{...})\` → копіювання в нативний сегмент через \`MemorySegment.copy\` → назад \`toArray(JAVA_INT)\`.
* \`heapSegment.isNative()\` — \`false\`, \`nativeSegment.isNative()\` — \`true\`.

**Матеріал:** [Нативна пам'ять → Сегменти масивів купи](#11-foreign-memory/sec-5) · [Нативна пам'ять → «Арифметика вказівників»](#11-foreign-memory/sec-2-h0)

### 1.4. Bits — біти і порядок байтів

| Метод / експеримент | Очікується |
| --- | --- |
| \`int floatBits(float f)\`: записати \`JAVA_FLOAT\`, прочитати \`JAVA_INT\` | \`floatBits(1.0f)\` = \`0x3F800000\` = \`Float.floatToRawIntBits(1.0f)\` |
| \`0x11223344\` з \`JAVA_INT.withOrder(BIG_ENDIAN)\`, друк байтів | \`11 22 33 44\` |
| те саме з \`LITTLE_ENDIAN\` | \`44 33 22 11\` |
| \`ByteOrder.nativeOrder()\` | надрукуйте |
| \`getAtIndex(JAVA_INT, ...)\` на зміщенні 1 | виняток вирівнювання |
| \`get(JAVA_INT_UNALIGNED, 1)\` | працює |

**Матеріал:** [Нативна пам'ять → Переосмислення бітів](#11-foreign-memory/sec-6) · [Нативна пам'ять → ValueLayout і зміщення](#11-foreign-memory/sec-2)
`
    },
    {
      title: "Етап 2: Структури",
      content: `
Опишіть C-структури в Java через \`MemoryLayout\`:

\`\`\`c
typedef struct { uint8_t r, g, b, a; } Pixel;            // 4 байти

typedef union {                                           // 4 байти
    uint32_t rgba;
    Pixel    parts;
} Color;

typedef struct {
    int32_t  width;
    int32_t  height;
    uint8_t  channels;        // 3 або 4
    /* 7 байтів вирівнювання */
    Pixel   *data;            // вказівник на width*height пікселів
} Image;                      // 24 байти на 64-бітній платформі
\`\`\`

### 2.1. Розкладки

| Розкладка | Вимоги / перевірка |
| --- | --- |
| \`Layouts.PIXEL\` | \`structLayout\` з чотирьох \`JAVA_BYTE\` |
| \`Layouts.COLOR\` | \`unionLayout\`; запишіть \`rgba = 0xFF102030\` і надрукуйте \`parts.r\`, \`parts.a\` |
| \`Layouts.IMAGE\` | явний \`MemoryLayout.paddingLayout(7)\`; \`IMAGE.byteSize() == 24\`, \`IMAGE.byteOffset(groupElement("data")) == 16\` |

Тест \`missingPadding()\`: та сама структура без padding → \`IllegalArgumentException\` при створенні розкладки.

**Матеріал:** [Нативна пам'ять → Структури](#11-foreign-memory/sec-3) · [Нативна пам'ять → Масиви структур](#11-foreign-memory/sec-3-h1)

### 2.2. Image

* \`Image.allocate(Arena arena, int w, int h)\` створює зображення \`w × h\` у нативній пам'яті \`arena\`: записує \`width\`, \`height\`, \`channels = 4\`. Виділяє структуру \`Image\` і окремо масив пікселів \`sequenceLayout(w * h, PIXEL)\`; вказівник на масив записується в поле \`data\` (\`ADDRESS\`).
* Доступ через \`VarHandle\` з шляхами: \`IMAGE.varHandle(groupElement("width"))\`; піксель \`(x, y)\` — \`PIXELS.varHandle(sequenceElement(), groupElement("r"))\` з індексом \`y * w + x\`.
* Вказівник \`data\` прочитайте назад як \`MemorySegment\` нульового розміру і розширте через \`reinterpret(w * h * 4)\` (або \`ADDRESS.withTargetLayout(...)\`).

**Матеріал:** [Нативна пам'ять → Масиви структур](#11-foreign-memory/sec-3-h1) · [Нативна пам'ять → Вказівники між структурами](#11-foreign-memory/sec-4)

### 2.3. Операції над пікселями

На чистій Java над нативною пам'яттю:

| Метод | Що робить |
| --- | --- |
| \`fill(Color)\` | зафарбовує всі пікселі одним кольором |
| \`gradient()\` | малює горизонтальний градієнт: \`r\` рівномірно зростає від 0 при \`x = 0\` до 255 при \`x = width - 1\` |
| \`grayscale()\` | перетворює на відтінки сірого: \`r = g = b = round(0.299 R + 0.587 G + 0.114 B)\`, альфа без змін |
| \`invert()\` | негатив: кожен канал \`r\`, \`g\`, \`b\` стає \`255 - канал\`, альфа без змін |
| \`writePpm(Path)\` | записує зображення у файл формату PPM: заголовок \`"P6\\n<w> <h>\\n255\\n"\` і RGB-байти (без альфи). Через \`FileChannel.write(segment.asByteBuffer())\`, без копіювання в \`byte[]\` |

Відкрийте результат переглядачем зображень (або GIMP).

**Матеріал:** [Нативна пам'ять → ValueLayout і зміщення](#11-foreign-memory/sec-2) · [Нативна пам'ять → «Арифметика вказівників»](#11-foreign-memory/sec-2-h0)
`
    },
    {
      title: "Етап 3: Функції стандартної бібліотеки C",
      content: `
Клас \`LibC\` зі \`static final MethodHandle\`:

| Функція | Що показує |
| --- | --- |
| \`strlen(const char*)\` | рядки: \`arena.allocateFrom(String)\` (UTF-8, з нулем у кінці); \`strlen("Привіт")\` = 12 — байти, а не символи |
| \`toupper(int)\` у циклі / \`strcat\` | читання результату через \`segment.getString(0)\` |
| \`qsort(void*, size_t, size_t, int(*)(const void*, const void*))\` | **зворотний виклик**: компаратор на Java (\`linker.upcallStub\`), сортування нативного масиву \`int\` за спаданням |
| \`getpid()\` / \`_getpid()\` (Windows) | пошук символу залежно від ОС |
| \`fopen\` неіснуючого файлу + \`errno\` | \`Linker.Option.captureCallState("errno")\`, читання \`errno\` і текст помилки через \`strerror\` |
| \`abs(int)\` | звичайний виклик і з \`Linker.Option.critical(false)\` |

### Вимоги

* Компаратор для \`qsort\` перехоплює **всі** винятки всередині upcall і повертає \`0\`; лічильник помилок доступний через \`LibC.callbackErrors()\`.
* \`size_t\` описуйте через \`linker.canonicalLayouts().get("size_t")\`, а не вручну \`JAVA_LONG\`.

**Матеріал:** [Нативні функції → Огляд](#11-foreign-functions/sec-0) · [Нативні функції → Рядки](#11-foreign-functions/sec-3) · [Нативні функції → Зворотні виклики](#11-foreign-functions/sec-6) · [Нативні функції → Обробка помилок: errno](#11-foreign-functions/sec-8)

### CallBench

Програма з \`main\`: 10 млн викликів \`abs\` звичайним і critical-дескриптором, плюс \`Math.abs\` для порівняння:

\`\`\`text
Math.abs:          5 ms
abs (normal):    210 ms
abs (critical):   60 ms
\`\`\`

**Матеріал:** [Нативні функції → Критичні виклики](#11-foreign-functions/sec-9)
`
    },
    {
      title: "Етап 4: Власна бібліотека C",
      content: `
### 4.1. imgproc.c

\`\`\`c
// imgproc.h
typedef void (*progress_cb)(int percent);

int  blur(Image *img, int radius, progress_cb cb);   // box blur; повертає 0 або код помилки
void histogram(const Image *img, int32_t out[256]);  // вихідний параметр: гістограма яскравості
int  brightest(const Image *img, int32_t *x, int32_t *y);   // два вихідні параметри
const char *imgproc_version(void);
\`\`\`

* \`blur\` викликає \`cb\` кожні 10% рядків; \`radius < 1\` → повертає \`-1\`.
* Збирання спільної бібліотеки:

| ОС | Команда |
| --- | --- |
| Linux | \`gcc -O2 -shared -fPIC -o libimgproc.so imgproc.c\` |
| macOS | \`gcc -O2 -dynamiclib -o libimgproc.dylib imgproc.c\` |
| Windows | \`cl /O2 /LD imgproc.c\` (з \`__declspec(dllexport)\`) |

**Матеріал:** [Нативні функції → Власна бібліотека C](#11-foreign-functions/sec-1)

### 4.2. ImgProc — обгортка

\`ImgProc implements AutoCloseable\`:

* у конструкторі — власна \`Arena.ofShared()\` і \`SymbolLookup.libraryLookup(path, arena)\`;
* \`close()\` закриває арену і вивантажує бібліотеку;
* жоден \`MethodHandle\` чи \`MemorySegment\` не «витікає» в публічний API: методи приймають і повертають \`Image\`, \`int[]\`, \`Point\`.

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`void blur(Image img, int radius, IntConsumer progress)\` | розмиває зображення на місці функцією \`blur\` з C і передає в \`progress\` відсоток виконання кожні 10% рядків | колбек прогресу — upcall у **confined**-арені на час виклику; код помилки (\`radius < 1\`) → виняток |
| \`int[] histogram(Image)\` | повертає гістограму яскравості: елемент \`i\` — кількість пікселів з яскравістю \`i\` (0..255) | \`int32_t[256]\` виділяється в тимчасовій арені й копіюється в \`int[]\` |
| \`Point brightest(Image)\` | повертає координати найяскравішого пікселя | два вихідні параметри \`int32_t*\` |
| \`String version()\` | повертає рядок версії бібліотеки з \`imgproc_version()\` | \`getString(0)\` з \`reinterpret\` |

**Матеріал:** [Нативні функції → Обгортка](#11-foreign-functions/sec-1-h1) · [Нативні функції → Структури](#11-foreign-functions/sec-5) · [Нативні функції → Нативні ресурси](#11-foreign-functions/sec-7)

### 4.3. BlurBench

Програма з \`main\`: \`blur\` радіусом 5 для зображення 4000×3000 — реалізація на Java (над тим самим \`MemorySegment\`) проти C. Друкує час обох і час 1 млн порожніх викликів \`imgproc_version\` (ціна самого переходу Java → C).

**Матеріал:** [Нативні функції → Критичні виклики](#11-foreign-functions/sec-9)

### 4.4. jextract і JNI (бонус)

* Згенеруйте прив'язки \`jextract --output src/gen -t pl.mini.img.gen native/imgproc.h\` і перепишіть один метод \`ImgProc\` на згенерований код.
* Реалізуйте \`imgproc_version\` через JNI (\`native\` метод, \`javac -h\`, C-файл з \`JNIEXPORT\`).

Закомітьте (без скомпільованих \`.so/.dll/.dylib\`), позначте тегом \`lab23\` і запуште.

**Матеріал:** [Нативні функції → jextract](#11-foreign-functions/sec-10) · [Нативні функції → JNI](#11-foreign-functions/sec-11)
`
    }
  ]
};
