export const lab19 = {
  id: "Lab19",
  title: "Лабораторна 19: Файлова система — утиліта інкрементного резервного копіювання",
  description: "Байтові потоки, ручне копіювання з буфером і transferTo, декоратори (буферизація, CheckedInputStream, GZIP, власний FilterInputStream), кодування тексту; Path, Files, атрибути, рекурсивний обхід і пошук, тимчасові каталоги, дискові томи і WatchService; бінарний індекс на DataOutputStream і RandomAccessFile; ZIP-архіви, захист від Zip Slip, ZipFile, ZIP як файлова система, JAR і GZIP.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви напишете консольну утиліту \`bkp\`, яка робить інкрементні резервні копії каталогу: перша копія містить усі файли, наступні — лише змінені. Стан попередньої копії зберігається в бінарному файлі-індексі.

\`\`\`text
bkp backup  <джерело> <каталог-копій>     # нова копія: backup-0001.zip, backup-0002.zip, ...
bkp list    <каталог-копій>               # перелік копій і кількість файлів у кожній
bkp restore <каталог-копій> <номер> <ціль>
bkp watch   <джерело> <каталог-копій>     # автоматична копія після змін
\`\`\`

\`\`\`text
src/main/java/pl/mini/bkp/
├── Bkp.java                  ← main, розбір команд
├── io/      Streams, CountingInputStream, Checksums, Gzip, Charsets
├── fs/      Snapshot, FileEntry, Cleanup, DiskSpace
├── index/   IndexWriter, IndexReader, IndexFile
└── archive/ ZipBackup, ZipRestore, Manifest, Watcher
\`\`\`

### Правила

* Лише стандартна бібліотека. Шляхи — \`Path\`, а не \`String\` (крім парсингу аргументів).
* Кожен відкритий потік, канал, \`ZipFile\`, \`FileSystem\`, \`DirectoryStream\` і \`Stream<Path>\` закривається через try-with-resources.
* Програма працює однаково на Windows і Linux: жодних \`"\\\\"\` чи \`"/"\` вручну при побудові шляхів у файловій системі.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
try (InputStream in = new BufferedInputStream(Files.newInputStream(src));
     OutputStream out = new GZIPOutputStream(new BufferedOutputStream(Files.newOutputStream(dst)))) {
    in.transferTo(out);
}
\`\`\`

\`\`\`java
Path rel = root.relativize(file);                       // a/b/c.txt
Path target = dest.resolve(rel).normalize();
if (!target.startsWith(dest)) throw new IOException("Zip Slip: " + rel);
\`\`\`

\`\`\`java
try (FileSystem zip = FileSystems.newFileSystem(zipPath, Map.of("create", "true"))) {
    Files.writeString(zip.getPath("/manifest.properties"), text);
}
\`\`\`
`
    },
    {
      title: "Етап 1: Потоки байтів і тексту",
      content: `
### 1.1. Потоки і декоратори

| Метод / клас | Що робить | Вимоги |
| --- | --- | --- |
| \`long Streams.copy(InputStream in, OutputStream out, int bufferSize)\` | копіює все з \`in\` в \`out\` порціями по \`bufferSize\` байтів і повертає кількість скопійованих байтів | ручний цикл \`read(byte[])\`/\`write(byte[], 0, n)\`; потоки **не** закриває |
| \`class CountingInputStream extends FilterInputStream\` | обгортка над потоком: читає так само, як вкладений потік, і рахує прочитані (і пропущені) байти — \`getCount()\` | перевизначте \`read()\`, \`read(byte[], int, int)\` і \`skip\` |
| \`long Checksums.crc32(Path file)\` | повертає контрольну суму CRC32 вмісту файлу | \`CheckedInputStream\` з \`CRC32\`, буфер 8 КБ |
| \`Gzip.compress(Path src, Path dst)\` / \`Gzip.decompress(Path src, Path dst)\` | стискає файл \`src\` у GZIP-файл \`dst\` / розпаковує назад; \`decompress(compress(f))\` дає байти, ідентичні \`f\` | \`GZIPOutputStream\` / \`GZIPInputStream\` |

**Матеріал:** [Потоки введення-виведення → Декоратори потоків](#07-io-streams/sec-3) · [Потоки введення-виведення → Буферизація](#07-io-streams/sec-3-h0) · [Потоки введення-виведення → Копіювання потоку](#07-io-streams/sec-1-h2)

### 1.2. Команда bkp bench

\`bkp bench <dir>\` записує 20 МБ по одному байту (\`write(int)\`) двома способами і друкує час:

\`\`\`text
unbuffered: 41230 ms
buffered:   95 ms
\`\`\`

* без буфера — \`Files.newOutputStream\`;
* з буфером — \`new BufferedOutputStream(Files.newOutputStream(...))\`.

**Матеріал:** [Потоки введення-виведення → Буферизація](#07-io-streams/sec-3-h0)

### 1.3. Довільний доступ

\`byte[] Streams.readRange(Path file, long offset, int length)\` повертає \`length\` байтів файлу, починаючи з позиції \`offset\`, не читаючи файл з початку. Через \`RandomAccessFile\` (\`seek\` + \`readFully\`).

**Матеріал:** [Потоки введення-виведення → Довільний доступ](#07-io-streams/sec-1-h3)

### 1.4. Текст і кодування

| Метод | Що робить | Вимоги |
| --- | --- | --- |
| \`Charsets.convert(Path src, Charset from, Path dst, Charset to)\` | перекодовує текстовий файл: читає \`src\` у кодуванні \`from\` і записує той самий текст у \`dst\` у кодуванні \`to\` | \`Files.newBufferedReader\`/\`newBufferedWriter\` |
| \`Optional<Charset> detectBom(Path file)\` | визначає кодування за BOM на початку файлу: UTF-8 (\`EF BB BF\`), UTF-16LE (\`FF FE\`), UTF-16BE (\`FE FF\`); без BOM → \`Optional.empty()\` | |

**Матеріал:** [Потоки введення-виведення → Адаптери: текст](#07-io-streams/sec-4) · [Потоки введення-виведення → Кодування](#07-io-streams/sec-4-h0)

### Тести

Додайте власний \`StreamsTest\`:

| Тест | Що перевірити |
| --- | --- |
| \`wrongCharset()\` | \`"Привіт"\` збережено у \`windows-1251\`: \`Files.readString(file, UTF_8)\` → \`MalformedInputException\`, а \`new String(bytes, UTF_8)\` містить \`'\\uFFFD'\` |
| \`convertRoundTrip()\` | \`windows-1251\` → \`UTF-8\` → читання дає \`"Привіт"\` |
| \`bom()\` | файли з трьома видами BOM і без BOM |
`
    },
    {
      title: "Етап 2: Файлова система",
      content: `
### 2.1. Snapshot

\`record FileEntry(String path, long size, long modified, long crc)\`: \`path\` — відносний шлях з \`/\` як роздільником на всіх ОС (\`root.relativize(p)\` + об'єднання \`getName(i)\`).

\`Snapshot.scan(Path root, Set<String> excludedDirs)\` описує поточний стан каталогу \`root\`: \`entries()\` — по одному \`FileEntry\` на кожен файл у всіх підкаталогах, \`warnings()\` — файли, які не вдалося прочитати. Через \`Files.walkFileTree\` + \`SimpleFileVisitor\`:

* каталоги з \`excludedDirs\` (\`.git\`, \`target\`) пропускаються через \`SKIP_SUBTREE\`;
* символьні посилання не відвідуються;
* помилки доступу (\`visitFileFailed\`) потрапляють у список попереджень, обхід продовжується;
* розмір і час зміни — з \`BasicFileAttributes\`, а не окремими \`Files.size\`/\`getLastModifiedTime\`.

**Матеріал:** [Файлова система → Рекурсивний обхід і пошук](#07-filesystem/sec-3-h1) · [Файлова система → Інформація про файл і атрибути](#07-filesystem/sec-2-h0)

### 2.2. Пошук і очищення

| Метод | Що робить | Через |
| --- | --- | --- |
| \`List<Path> Cleanup.findOld(Path root, String glob, Duration olderThan)\` | знаходить у \`root\` і підкаталогах файли, що відповідають шаблону \`glob\` (\`"**/*.tmp"\`) і змінювалися востаннє давніше, ніж \`olderThan\` тому | \`Files.find\` + \`BiPredicate<Path, BasicFileAttributes>\` + \`PathMatcher\` (\`"glob:" + glob\`) |
| \`List<Path> Cleanup.listTop(Path dir)\` | повертає файли \`*.zip\` і \`*.idx\` безпосередньо в \`dir\` (без підкаталогів), за назвою | \`DirectoryStream\` з фільтром \`"*.{zip,idx}"\` |

**Матеріал:** [Файлова система → Рекурсивний обхід і пошук](#07-filesystem/sec-3-h1) · [Файлова система → Операції з файлами: Files](#07-filesystem/sec-2)

### 2.3. Атрибути і шляхи

* \`bkp list\` для кожної копії друкує розмір, час створення, власника (\`Files.getOwner\`) і, якщо ФС підтримує (\`supportedFileAttributeViews()\`), POSIX-права або DOS-атрибути.
* \`bkp backup\` приймає відносні шляхи і \`~\`: \`~\` → \`System.getProperty("user.home")\`, решта — \`toAbsolutePath()\`/\`toRealPath()\`.
* Метод зі «старим» параметром \`java.io.File\` перепишіть на \`Path\` (\`toPath()\`).

**Матеріал:** [Файлова система → Інформація про файл і атрибути](#07-filesystem/sec-2-h0) · [Файлова система → Поєднання шляхів](#07-filesystem/sec-1-h0)

### 2.4. DiskSpace

* \`DiskSpace.check(Path target, long needed)\` перевіряє, що на томі, де лежить \`target\`, вільно щонайменше \`needed\` байтів (\`FileStore.getUsableSpace()\`); якщо так — нічого не робить, інакше → \`IOException("not enough space on <store>: need X MB, have Y MB")\`.
* \`bkp list\` друкує також усі томи \`FileSystems.getDefault().getFileStores()\` з типом і вільним місцем.

**Матеріал:** [Файлова система → Дискові томи](#07-filesystem/sec-4)

### Тести: шляхи

Тест \`PathsTest\` — \`assertEquals\` для кожного виразу:

\`\`\`java
Path.of("a/./b/../c").normalize()
Path.of("a/b").resolve("c")             Path.of("a/b").resolveSibling("c")
Path.of("a/../b").startsWith("b")       Path.of("a/../b").normalize().startsWith("b")
Path.of("/x/y").relativize(Path.of("/x/z/w"))
\`\`\`

Для \`toRealPath()\` створіть у \`@TempDir\` файл і перевірте, що \`toRealPath()\` неіснуючого шляху → \`NoSuchFileException\`.

**Матеріал:** [Файлова система → Шляхи: Path](#07-filesystem/sec-1) · [Файлова система → Поєднання шляхів](#07-filesystem/sec-1-h0)
`
    },
    {
      title: "Етап 3: Бінарний індекс",
      content: `
Після кожної копії поруч зберігається \`backup-NNNN.idx\`:

\`\`\`text
int     magic   = 0x424B5031 ("BKP1")
short   version = 1
int     count                     ← кількість записів
long    createdAt (epoch millis)
запис × count:
    UTF     path                  (DataOutputStream.writeUTF)
    long    size
    long    modified
    long    crc
\`\`\`

### 3.1. IndexWriter

\`new IndexWriter(Path file, long createdAt)\` створює файл індексу, \`add(FileEntry)\` дописує запис, \`close()\` завершує файл (\`IndexWriter implements AutoCloseable\`). Кількість записів наперед невідома, тому:

1. \`DataOutputStream(BufferedOutputStream(...))\`.
2. Спочатку записує \`count = 0\` і дописує записи по одному.
3. Наприкінці **оновлює заголовок на місці** через \`RandomAccessFile\`: \`seek(6)\` + \`writeInt(count)\`.

**Матеріал:** [Потоки введення-виведення → Адаптери: бінарні дані](#07-io-streams/sec-5)

### 3.2. IndexReader

\`List<FileEntry> IndexReader.read(Path file)\` читає індекс і повертає записи в тому порядку, в якому їх записано.

| Ситуація | Результат |
| --- | --- |
| невірний \`magic\` | \`IOException("not a bkp index")\` |
| обрізаний файл | \`EOFException\` з повідомленням, скільки записів прочитано |

\`Map<String, FileEntry> IndexFile.load(Path)\` повертає ті самі записи як мапу «шлях → запис»; знадобиться на етапі 4 для пошуку змін.

**Матеріал:** [Потоки введення-виведення → Адаптери: бінарні дані](#07-io-streams/sec-5) · [Потоки введення-виведення → Довільний доступ](#07-io-streams/sec-1-h3)

### Тести

| Тест | Що перевірити |
| --- | --- |
| \`roundTrip()\` | запис і читання 1000 записів |
| \`truncated()\` | файл, обрізаний посередині запису → \`EOFException\` |
| \`longPath()\` | шлях довший за 65 535 байтів UTF-8 → \`UTFDataFormatException\` при записі |
`
    },
    {
      title: "Етап 4: Архіви й стеження",
      content: `
### 4.1. ZipBackup

\`Path ZipBackup.backup(Path source, Path backupDir)\` робить чергову інкрементальну копію каталогу \`source\` у \`backupDir\` (каталоги \`.git\` і \`target\` не копіюються) і повертає шлях до створеного архіву:

1. Порівняйте поточний \`Snapshot\` з індексом попередньої копії.
2. Нові або змінені файли (інший \`size\`, \`modified\` або \`crc\`) запишіть у \`backup-NNNN.zip\` через \`ZipOutputStream\` з \`ZipEntry.setLastModifiedTime\`.
3. Видалені файли перелічіть у \`deleted.txt\` усередині архіву.
4. Відкрийте той самий архів як **файлову систему** (\`FileSystems.newFileSystem\`) і додайте \`manifest.properties\`: номер копії, джерело, кількість файлів, час.

Перша копія — повна. Перевірка: після змін 1 і 5 файлів \`bkp list\` показує, що 2-га і 3-тя копії містять рівно 1 і 5 файлів.

**Матеріал:** [Архіви → Створення архіву з каталогу](#07-archives/sec-1-h0)

### 4.2. ZipRestore

* \`ZipRestore.restore(Path backupDir, int number, Path target)\` відновлює в \`target\` стан джерела на момент копії \`number\`: послідовно розпаковує копії 1..\`number\`, видаляючи файли з \`deleted.txt\`. Самі \`manifest.properties\` і \`deleted.txt\` не відновлюються.
* **Захист від Zip Slip:** перед записом перевірте \`target.resolve(name).normalize().startsWith(target)\`.
* Тест: «зловмисний» архів із записом \`../../evil.txt\` → відновлення кидає виняток, файл поза \`target\` не створюється.
* \`bkp list\` читає кількість записів і \`manifest.properties\` через \`ZipFile\` — без розпакування всього архіву.

**Матеріал:** [Архіви → Розпакування і захист від Zip Slip](#07-archives/sec-1-h1) · [Архіви → Довільний доступ: ZipFile](#07-archives/sec-1-h2)

### 4.3. Watcher

\`bkp watch\`:

* реєструє \`WatchService\` на джерелі й усіх підкаталогах; нові каталоги — на льоту;
* друкує події \`ENTRY_CREATE/MODIFY/DELETE\`;
* запускає \`backup\` не частіше, ніж раз на 5 секунд після останньої події (debounce);
* обробляє \`OVERFLOW\`.

**Матеріал:** [Файлова система → Події файлової системи](#07-filesystem/sec-5)

### 4.4. JAR і GZIP

* Зберіть утиліту в \`bkp.jar\`: \`jar --create --file bkp.jar --main-class pl.mini.bkp.Bkp -C target/classes .\`, запустіть \`java -jar bkp.jar list ...\`.
* \`bkp version\` читає \`Main-Class\` з власного \`MANIFEST.MF\` через \`JarFile.getManifest()\`.
* Опція \`--gzip-index\` зберігає індекс як \`.idx.gz\` — лише додаванням декоратора \`GZIPOutputStream\`/\`GZIPInputStream\`, без змін у форматі.

Закомітьте, позначте тегом \`lab19\` і запуште.

**Матеріал:** [Архіви → JAR](#07-archives/sec-1-h4) · [Архіви → GZIP і TAR](#07-archives/sec-2)
`
    }
  ]
};
