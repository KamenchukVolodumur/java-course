export const lab19 = {
  id: "Lab19",
  title: "Лабораторна 19: Файлова система — утиліта інкрементного резервного копіювання",
  description: "Байтові потоки, ручне копіювання з буфером і transferTo, декоратори (буферизація, CheckedInputStream, GZIP, власний FilterInputStream), кодування тексту; Path, Files, атрибути, рекурсивний обхід і пошук, тимчасові каталоги, дискові томи і WatchService; бінарний індекс на DataOutputStream і RandomAccessFile; ZIP-архіви, захист від Zip Slip, ZipFile, ZIP як файлова система, JAR і GZIP.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 07.1 «Потоки введення-виведення», 07.2 «Файлова система», 07.3 «Архіви» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Потоки байтів і тексту (3 б.)",
      content: `
### Streams і декоратори

* \`long copy(InputStream in, OutputStream out, int bufferSize)\` — ручний цикл \`read(byte[])\`/\`write(byte[], 0, n)\`, повертає кількість байтів. Не закриває потоки (це обов'язок того, хто їх відкрив).
* \`class CountingInputStream extends FilterInputStream\` — рахує прочитані байти (\`getCount()\`); перевизначте **обидва** \`read()\` і \`read(byte[], int, int)\`, а також \`skip\`.
* \`long Checksums.crc32(Path file)\` — через \`CheckedInputStream\` з \`CRC32\`, буфер 8 КБ.
* \`Gzip.compress(Path src, Path dst)\` і \`Gzip.decompress(Path src, Path dst)\`.

❓ Виміряйте час запису 20 МБ по одному байту (\`write(int)\`) у \`Files.newOutputStream\` **без** буфера і **з** \`BufferedOutputStream\`. Поясніть різницю. Що робить \`flush()\` і чому після \`close()\` він не потрібен? Що станеться з даними в буфері, якщо забути \`close()\`?

### Довільний доступ

* \`byte[] readRange(Path file, long offset, int length)\` — через \`RandomAccessFile\` (\`seek\` + \`readFully\`). ❓ Чому для файлу розміром 4 ГБ ручне \`skip\` на \`InputStream\` гірше за \`seek\`?

### Текст і кодування

* \`Charsets.convert(Path src, Charset from, Path dst, Charset to)\` — через \`InputStreamReader\`/\`OutputStreamWriter\` (або \`Files.newBufferedReader\`/\`newBufferedWriter\`).
* \`Optional<Charset> detectBom(Path file)\` — розпізнає BOM UTF-8 (\`EF BB BF\`), UTF-16 LE/BE.
* ❓ Збережіть рядок \`"Привіт"\` у \`windows-1251\` і прочитайте як UTF-8. Що отримаєте і чому \`Files.readString\` кидає \`MalformedInputException\`, а \`new String(bytes, UTF_8)\` — ні?
`
    },
    {
      title: "Етап 2: Файлова система (3 б.)",
      content: `
### Snapshot

* \`record FileEntry(String path, long size, long modified, long crc)\`; \`path\` — відносний шлях з \`/\` як роздільником (однаковий на всіх ОС): \`root.relativize(p)\` + об'єднання \`getName(i)\`.
* \`Snapshot.scan(Path root, Set<String> excludedDirs)\` — через \`Files.walkFileTree\` з \`SimpleFileVisitor\`: пропускає каталоги з \`excludedDirs\` (\`.git\`, \`target\`) через \`SKIP_SUBTREE\`, символьні посилання не відвідує, помилки доступу (\`visitFileFailed\`) записує в список попереджень і продовжує.
* Розмір і час зміни беріть з \`BasicFileAttributes\`, а не окремими викликами \`Files.size\`/\`getLastModifiedTime\`. ❓ Чому?

### Пошук і очищення

* \`Cleanup.findOld(Path root, String glob, Duration olderThan)\` — через \`Files.find\` з \`BiPredicate<Path, BasicFileAttributes>\` і \`PathMatcher\` (\`FileSystems.getDefault().getPathMatcher("glob:**/*.tmp")\`).
* \`Cleanup.listTop(Path dir)\` — \`DirectoryStream\` з фільтром \`"*.{zip,idx}"\`.

### Атрибути, шляхи, спеціальні каталоги

* У \`Bkp list\` для кожної копії друкуйте розмір, час створення, власника (\`Files.getOwner\`) і, якщо ФС підтримує (\`supportedFileAttributeViews()\`), POSIX-права або DOS-атрибути.
* \`bkp backup\` приймає відносні шляхи і \`~\`: розгорніть \`~\` через \`System.getProperty("user.home")\`, решту — \`Path.of("").toAbsolutePath()\`/\`toRealPath()\`.
* ❓ Поясніть на прикладах різницю між \`normalize()\`, \`toAbsolutePath()\` і \`toRealPath()\`; між \`resolve\` і \`resolveSibling\`; що повертає \`Path.of("a/../b").startsWith("b")\`.
* Легасі: у \`Bkp\` є метод, який приймає \`java.io.File\` зі «старого API». Перетворіть його на \`Path\` (\`toPath()\`) і поясніть два недоліки \`File\` (наприклад, \`delete()\` повертає \`boolean\` без причини).

### DiskSpace

* Перед копіюванням \`DiskSpace.check(Path target, long needed)\` перевіряє \`FileStore.getUsableSpace()\` і кидає \`IOException("not enough space on <store>: need X MB, have Y MB")\`.
* \`bkp list\` також друкує всі томи \`FileSystems.getDefault().getFileStores()\` з типом і вільним місцем.
`
    },
    {
      title: "Етап 3: Бінарний індекс (2 б.)",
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

* \`IndexWriter\` — \`DataOutputStream(BufferedOutputStream(...))\`. Спочатку записує \`count = 0\`, далі дописує записи й **оновлює заголовок на місці** через \`RandomAccessFile\` (\`seek(6)\` + \`writeInt\`). ❓ Чому не можна просто знати \`count\` заздалегідь при потоковому скануванні дуже великого дерева?
* \`IndexReader\` — \`DataInputStream\`; невірний \`magic\` → \`IOException("not a bkp index")\`; обрізаний файл → \`EOFException\` з повідомленням, скільки записів прочитано.
* \`Map<String, FileEntry> IndexFile.load(Path)\` використовується в етапі 4 для пошуку змін.
* ❓ Чому \`writeUTF\` не підходить для рядків довших за 65 535 байтів і як це обійти?
`
    },
    {
      title: "Етап 4: Архіви й стеження (2 б.)",
      content: `
### ZipBackup

* Порівнює поточний \`Snapshot\` з індексом попередньої копії: нові або змінені файли (інший \`size\`, \`modified\` або \`crc\`) потрапляють у \`backup-NNNN.zip\` через \`ZipOutputStream\`, з \`ZipEntry.setLastModifiedTime\`. Видалені файли перелічуються в \`deleted.txt\` усередині архіву.
* Після запису \`ZipOutputStream\` відкрийте той самий архів як **файлову систему** (\`FileSystems.newFileSystem\`) і додайте \`manifest.properties\` (номер копії, джерело, кількість файлів, час) через \`Files.writeString\`.
* Перша копія — повна; ❓ заповніть таблицю розмірів трьох послідовних копій після змін 1 і 5 файлів.

### ZipRestore

* Відновлює стан на копію N: послідовно розпаковує копії 1..N, видаляючи файли з \`deleted.txt\`.
* **Захист від Zip Slip:** перед записом кожного запису перевірте, що \`target.resolve(name).normalize().startsWith(target)\`. Створіть «зловмисний» архів із записом \`../../evil.txt\` і покажіть, що відновлення його відхиляє.
* \`bkp list\` читає кількість записів і \`manifest.properties\` через \`ZipFile\` (довільний доступ, без розпакування всього архіву).

### Watcher

* \`bkp watch\` реєструє \`WatchService\` на джерелі й усіх підкаталогах (для нових каталогів — реєструє на льоту), друкує події \`ENTRY_CREATE/MODIFY/DELETE\` і запускає \`backup\` не частіше, ніж раз на 5 секунд після останньої події (debounce). Обробіть \`OVERFLOW\`.

### JAR і GZIP

* Зберіть утиліту в \`bkp.jar\` (\`jar --create --file bkp.jar --main-class pl.mini.bkp.Bkp -C target/classes .\`) і запустіть \`java -jar bkp.jar list ...\`. Прочитайте \`MANIFEST.MF\` програмно через \`JarFile.getManifest()\`.
* Опція \`--gzip-index\` зберігає індекс стиснутим (\`.idx.gz\`) — лише додаванням декоратора \`GZIPOutputStream\`/\`GZIPInputStream\`, без змін у форматі. ❓ Чому GZIP стискає лише один потік, а для кількох файлів його поєднують з TAR?

Закомітьте, позначте тегом \`lab19\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Навіщо обгортати FileOutputStream у BufferedOutputStream при записі по одному байту?",
      options: [
        "Щоб увімкнути стиснення",
        "Кожен write(int) без буфера — окремий системний виклик; буфер накопичує байти і пише їх блоками",
        "Без буфера не можна писати бінарні дані",
        "Щоб файл закрився автоматично"
      ],
      answer: 1,
      explanation: "Декоратор буферизації радикально зменшує кількість звернень до ОС."
    },
    {
      question: "Як захиститися від Zip Slip під час розпакування?",
      options: [
        "Перевірити, що ім'я запису закінчується на .txt",
        "Нормалізувати шлях target.resolve(name).normalize() і перевірити, що він починається з цільового каталогу",
        "Розпаковувати лише архіви, створені Java",
        "Використати ZipFile замість ZipInputStream"
      ],
      answer: 1,
      explanation: "Запис з ім'ям ../../x після resolve виходить за межі каталогу; перевірка startsWith після normalize це виявляє."
    },
    {
      question: "Чому розмір і час зміни файлу краще брати з BasicFileAttributes, а не викликами Files.size і Files.getLastModifiedTime?",
      options: [
        "Files.size не працює з великими файлами",
        "Атрибути читаються одним системним викликом і узгоджено між собою, а окремі виклики — кілька звернень до ФС",
        "BasicFileAttributes точніші на рівні наносекунд",
        "Це єдиний спосіб на Windows"
      ],
      answer: 1,
      explanation: "При обході тисяч файлів різниця відчутна; до того ж walkFileTree уже передає атрибути у visitFile."
    }
  ]
};
