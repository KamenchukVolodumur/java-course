export const lab23 = {
  id: "Lab23",
  title: "Лабораторна 23: Нативний код — обробка зображень на FFM API",
  description: "MemorySegment і арени (confined, shared, auto, global), межі й потоки доступу, ValueLayout, порядок байтів і переосмислення бітів, сегменти масивів купи; структури з вирівнюванням, об'єднання, масиви структур і вказівники між ними; виклик функцій стандартної бібліотеки C, рядки, зворотні виклики (qsort), errno і критичні виклики; власна бібліотека C з вихідними параметрами й колбеком прогресу, обгортка AutoCloseable, jextract і порівняння з JNI.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 11.1 «Нативна пам'ять», 11.2 «Нативні функції» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Сегменти й арени (2 б.)",
      content: `
Клас \`Segments\` — серія експериментів; кожен друкує результат, а очікувані винятки перехоплюються й друкуються з назвою класу.

1. Виділіть 10 млн \`int\` в \`Arena.ofConfined()\`, заповніть \`i * 3\`, порахуйте суму через \`getAtIndex\`. Порівняйте час з \`int[]\` тієї ж довжини.
2. **Межі**: читання індексу 10 млн → \`IndexOutOfBoundsException\`. **Час життя**: збережіть сегмент у змінну, закрийте арену й прочитайте → \`IllegalStateException\`. **Потоки**: читання confined-сегмента з іншого потоку → \`WrongThreadException\`; з \`Arena.ofShared()\` — працює.
3. \`Arena.ofAuto()\` — сегмент звільняє GC; \`Arena.global()\` — ніколи. ❓ Заповніть таблицю: хто звільняє пам'ять, коли, з яких потоків доступ, чи можна закрити явно — для всіх чотирьох арен.
4. \`asSlice(offset, length)\` — «вікно» без копіювання; зміна через зріз видна в оригіналі.
5. **Сегменти купи**: \`MemorySegment.ofArray(new int[]{...})\`, копіювання в нативний сегмент через \`MemorySegment.copy\` і назад \`toArray(JAVA_INT)\`. ❓ Чому сегмент купи не можна передати в нативну функцію (без \`critical(true)\`)?

### Bits — переосмислення бітів і порядок байтів

* \`int floatBits(float f)\` — запишіть \`JAVA_FLOAT\` і прочитайте \`JAVA_INT\` з того самого сегмента; порівняйте з \`Float.floatToRawIntBits\`. Для \`1.0f\` — \`0x3F800000\`.
* Запишіть \`int\` \`0x11223344\` з \`JAVA_INT.withOrder(BIG_ENDIAN)\` і надрукуйте байти по одному; повторіть з \`LITTLE_ENDIAN\`. ❓ Який порядок у вашої машини (\`ByteOrder.nativeOrder()\`)?
* «Арифметика вказівників»: пройдіть сегмент байтів із кроком 4 через \`getAtIndex(JAVA_INT_UNALIGNED, ...)\` з довільним зміщенням і поясніть, навіщо \`_UNALIGNED\`.
`
    },
    {
      title: "Етап 2: Структури (3 б.)",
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

* \`Layouts.IMAGE\` — \`structLayout\` з явним \`MemoryLayout.paddingLayout(7)\`; перевірте \`IMAGE.byteSize() == 24\` і \`IMAGE.byteOffset(groupElement("data")) == 16\`. ❓ Що станеться без padding (Java кине виняток вирівнювання — який)?
* \`Layouts.COLOR\` — \`unionLayout\`. Запишіть \`rgba = 0xFF102030\` і прочитайте \`parts.r\`, \`parts.a\`. ❓ Поясніть результат через порядок байтів.
* \`Image.allocate(Arena arena, int w, int h)\` — виділяє структуру \`Image\` і окремо масив пікселів \`sequenceLayout(w * h, PIXEL)\`, записує вказівник на масив у поле \`data\` (\`ADDRESS\`).
* Доступ через \`VarHandle\` з шляхами: \`IMAGE.varHandle(groupElement("width"))\`, піксель \`(x, y)\` — через \`PIXELS.varHandle(sequenceElement(), groupElement("r"))\` з індексом \`y * w + x\`.
* Прочитайте вказівник \`data\` назад як \`MemorySegment\` нульового розміру і розширте через \`reinterpret(w * h * 4)\` (або \`ADDRESS.withTargetLayout(...)\`). ❓ Чому FFM повертає сегменти нульового розміру для «чужих» вказівників і чим небезпечний \`reinterpret\`?
* Операції на чистій Java над нативною пам'яттю: \`fill(Color)\`, \`gradient()\`, \`grayscale()\` (\`0.299 R + 0.587 G + 0.114 B\`), \`invert()\`.
* \`writePpm(Path)\` — збереження у формат PPM (\`P6\`, заголовок + RGB-байти) через \`FileChannel.write(segment.asByteBuffer())\` без копіювання в \`byte[]\`. Відкрийте результат переглядачем зображень (або GIMP).
`
    },
    {
      title: "Етап 3: Функції стандартної бібліотеки C (2 б.)",
      content: `
Клас \`LibC\` з \`static final MethodHandle\` для:

| Функція | Що показує |
| --- | --- |
| \`strlen(const char*)\` | рядки: \`arena.allocateFrom(String)\` (UTF-8, з нулем у кінці); ❓ чому \`strlen("Привіт")\` = 12, а не 6? |
| \`toupper(int)\` у циклі / \`strcat\` | читання результату через \`segment.getString(0)\` |
| \`qsort(void*, size_t, size_t, int(*)(const void*, const void*))\` | **зворотний виклик**: компаратор на Java (\`linker.upcallStub\`), сортування нативного масиву \`int\` за спаданням |
| \`getpid()\` / \`_getpid()\` (Windows) | пошук символу залежно від ОС |
| \`fopen\` неіснуючого файлу + \`errno\` | \`Linker.Option.captureCallState("errno")\`, читання \`errno\` зі структури стану і текст помилки через \`strerror\` |
| \`abs(int)\` | \`Linker.Option.critical(false)\` — ❓ виміряйте різницю швидкості для 10 млн викликів і поясніть, коли critical-виклики доречні |

* ❓ Що станеться, якщо колбек \`qsort\` кине виняток? Чому в upcall треба перехоплювати все всередині?
* ❓ Чому неправильний \`FunctionDescriptor\` (наприклад, \`JAVA_INT\` замість \`JAVA_LONG\` для \`size_t\`) не ловиться компілятором і чим це загрожує?
`
    },
    {
      title: "Етап 4: Власна бібліотека C (3 б.)",
      content: `
### imgproc.c

\`\`\`c
// imgproc.h
typedef void (*progress_cb)(int percent);

int  blur(Image *img, int radius, progress_cb cb);   // box blur; повертає 0 або код помилки
void histogram(const Image *img, int32_t out[256]);  // вихідний параметр: гістограма яскравості
int  brightest(const Image *img, int32_t *x, int32_t *y);   // два вихідні параметри
const char *imgproc_version(void);
\`\`\`

* Зберіть спільну бібліотеку: \`gcc -O2 -shared -fPIC -o libimgproc.so imgproc.c\` (Linux), \`-dynamiclib -o libimgproc.dylib\` (macOS) або \`cl /O2 /LD imgproc.c\` (Windows, з \`__declspec(dllexport)\`).
* \`blur\` викликає \`cb\` кожні 10% рядків, \`radius < 1\` → повертає \`-1\`.

### ImgProc — обгортка

* \`ImgProc implements AutoCloseable\`: у конструкторі — власна \`Arena.ofShared()\` і \`SymbolLookup.libraryLookup(path, arena)\`; \`close()\` закриває арену і вивантажує бібліотеку. Жоден \`MethodHandle\` чи \`MemorySegment\` не «витікає» в публічний API: методи приймають і повертають ваші класи \`Image\`, \`int[]\`, \`Point\`.
* \`blur(Image img, int radius, IntConsumer progress)\` — колбек прогресу створюється як upcall у **confined**-арені на час виклику. Код помилки → виняток.
* \`int[] histogram(Image)\` — вихідний масив \`int32_t[256]\` виділяється в тимчасовій арені й копіюється в \`int[]\`.
* \`Point brightest(Image)\` — два вихідні параметри \`int32_t*\`.
* ❓ Порівняйте час \`blur\` радіусом 5 для зображення 4000×3000: реалізація на Java (над тим самим \`MemorySegment\`) проти C. Чи завжди нативний код швидший? Скільки коштує сам виклик?

### jextract і JNI (бонус, без балів)

* Згенеруйте прив'язки \`jextract --output src/gen -t pl.mini.img.gen native/imgproc.h\` і перепишіть один метод \`ImgProc\` на згенерований код. ❓ Що з ручного опису \`Image\` jextract зробив за вас?
* Реалізуйте \`imgproc_version\` через JNI (\`native\` метод, \`javac -h\`, C-файл з \`JNIEXPORT\`) і порівняйте обсяг коду й кроки збирання з FFM.

Закомітьте (без скомпільованих \`.so/.dll/.dylib\`), позначте тегом \`lab23\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Сегмент виділено в Arena.ofConfined(), арену закрито. Що станеться при спробі прочитати сегмент?",
      options: [
        "Повернеться випадкове значення з уже звільненої пам'яті",
        "IllegalStateException: FFM перевіряє час життя сегмента і не допускає use-after-free",
        "JVM аварійно завершиться",
        "Сегмент буде автоматично перевиділено"
      ],
      answer: 1,
      explanation: "Перевірки часу життя, меж і потоку доступу — головна відмінність FFM від Unsafe і «сирих» вказівників."
    },
    {
      question: "Навіщо в розкладці структури Image явний paddingLayout(7) перед полем-вказівником?",
      options: [
        "Для економії пам'яті",
        "Щоб відтворити вирівнювання, яке додає компілятор C: вказівник має починатися зі зміщення, кратного 8, інакше розкладка не збігатиметься з C",
        "Щоб поле data стало необов'язковим",
        "Цього вимагає лише Windows"
      ],
      answer: 1,
      explanation: "FFM не додає вирівнювання автоматично й перевіряє його; розкладка має байт у байт збігатися з C-структурою."
    },
    {
      question: "Що таке upcall у FFM API?",
      options: [
        "Виклик Java-методу з іншого потоку",
        "Нативний вказівник на функцію, який веде в Java-код; його передають у C як колбек (наприклад, компаратор для qsort)",
        "Підвищення пріоритету потоку",
        "Виклик C-функції з Java"
      ],
      answer: 1,
      explanation: "Downcall — з Java в C, upcall — з C в Java; upcall-заглушка живе, доки жива її арена."
    }
  ]
};
