export const lab22 = {
  id: "Lab22",
  title: "Лабораторна 22: Міжпроцесна взаємодія — мережеве key-value сховище",
  description: "Дочірні процеси, канали stdin/stdout, взаємні блокування на потоках, конвеєри процесів і ProcessHandle; адреси, DNS, URI і мережеві інтерфейси; бінарний протокол із кадруванням поверх TCP, сервер з потоком на клієнта й неблокувальний сервер на Selector, опції сокетів; виявлення сервера через UDP multicast і broadcast з повторними спробами; журнал у файлі, відображеному в пам'ять, і спільна пам'ять між процесами; серіалізація Jackson з поліморфізмом, Gson і вбудована серіалізація Java.",
  sections: [
    {
      title: "Перед початком",
      content: `
Ви напишете міні-Redis: сервер \`kvd\`, який зберігає пари ключ-значення, приймає команди по TCP, оголошує себе в мережі через UDP і переживає перезапуск завдяки журналу у файлі, відображеному в пам'ять. Клієнт \`kv\` знаходить сервер сам.

\`\`\`text
kvd   --port 7000 --data ./data          # сервер
kv    put user:1 '{"type":"text","value":"Ann"}'
kv    get user:1
kv    keys user:
\`\`\`

\`\`\`text
src/main/java/pl/mini/kv/
├── proc/     Workers, Pipelines, ProcInfo
├── net/      NetInfo
├── proto/    Frame, FrameCodec, Command, Response
├── server/   BlockingServer, NioServer, Store
├── client/   KvClient, Discovery
├── udp/      Announcer, PingService
├── storage/  MappedLog, SharedCounter
└── json/     Value, Snapshots, Config
\`\`\`

### Правила

* Будь-який сокет, канал, \`Selector\`, процес і \`Arena\` закриваються детерміновано.
* Протокол — **бінарний** (етап 3), JSON — лише в значеннях і знімках (етап 4).
* Усі тести мережевої частини запускаються на \`localhost\`. Сканування чужих хостів заборонено.
`
    },
    {
      title: "Швидке повторення теорії",
      content: `
\`\`\`java
Process p = new ProcessBuilder("java", "-version").redirectErrorStream(true).start();
String out = new String(p.getInputStream().readAllBytes());
int code = p.waitFor();
\`\`\`

\`\`\`text
кадр:  [int length][byte type][payload: length-1 байт]
TCP — потік байтів, а не повідомлень: один read() може повернути пів кадру або два кадри.
\`\`\`

\`\`\`java
try (var socket = new MulticastSocket(4446)) {
    socket.joinGroup(new InetSocketAddress(GROUP, 0), NetworkInterface.getByName("lo"));
    socket.receive(packet);
}
\`\`\`
`
    },
    {
      title: "Етап 1: Процеси й канали",
      content: `
### 1.1. Workers — дитина з тієї ж програми

\`kvd --worker\` — режим «важких» обчислень в окремому процесі:

| Вхід (stdin) | Вихід (stdout) |
| --- | --- |
| \`HASH <текст>\` | \`<sha-256 hex>\` |

Батьківський процес — клас \`Workers\`: \`String hash(String text)\` надсилає дитині \`HASH <text>\` і повертає її відповідь — SHA-256 байтів UTF-8 тексту в hex. Як він працює:

1. запускає дитину **тією самою** командою JVM: \`ProcessHandle.current().info().command()\` + \`-cp\` з \`System.getProperty("java.class.path")\`;
2. пише запити в \`getOutputStream()\`, читає відповіді з \`getInputStream()\`;
3. stderr дитини перенаправляє у файл (\`redirectError\`);
4. після останнього запиту закриває stdin дитини і чекає \`waitFor()\`.

**Матеріал:** [Процеси і канали → Батько й дитина в одній програмі](#10-processes-pipes/sec-2) · [Процеси і канали → Стандартні потоки як канали](#10-processes-pipes/sec-1-h0)

### 1.2. Взаємне блокування і його виправлення

1. Додайте режим \`kvd --worker --noisy\`: дитина перед кожною відповіддю пише в stderr 1 МБ.
2. Батько без \`redirectError\` читає лише stdout — обидва процеси зависають. Тест \`deadlock()\` фіксує це через \`waitFor(3, SECONDS) == false\` і примусово знищує дитину.
3. Виправте двома способами — тест на кожен:
   * окремий потік, що вичитує stderr;
   * \`redirectError(Redirect.DISCARD)\` або у файл.

**Матеріал:** [Процеси і канали → Кінець даних і взаємні блокування](#10-processes-pipes/sec-1-h1)

### 1.3. Pipelines і ProcessHandle

* \`ProcessBuilder.startPipeline(...)\` з трьох процесів: (Linux/macOS) \`cat access.log | grep GET | wc -l\`; (Windows) три копії вашої програми в режимах \`--emit\`, \`--filter\`, \`--count\`. Надрукуйте код завершення останнього.
* \`ProcInfo\` друкує PID, команду, час старту, CPU-час поточного процесу і всіх нащадків (\`descendants()\`).
* \`onExit().thenAccept(...)\` повідомляє про завершення дитини.

Бонус: іменований канал (\`mkfifo\` на Linux або \`\\\\.\\pipe\\kv\` на Windows через \`RandomAccessFile\`).

**Матеріал:** [Процеси і канали → Ланцюжки процесів](#10-processes-pipes/sec-2-h0) · [Процеси і канали → ProcessHandle](#10-processes-pipes/sec-2-h1)
`
    },
    {
      title: "Етап 2: Мережа",
      content: `
\`NetInfo\` — діагностична утиліта. Друкує:

| Розділ | Що |
| --- | --- |
| DNS | \`InetAddress.getAllByName("localhost")\`, \`getByName("example.com")\` (усі IPv4/IPv6-адреси), \`getCanonicalHostName()\` |
| час DNS | час першого і повторного розв'язання того самого імені (\`System.nanoTime()\`) |
| особливі адреси | \`getLoopbackAddress()\`, \`getLocalHost()\`, \`0.0.0.0\` |
| інтерфейси | \`NetworkInterface.networkInterfaces()\`: ім'я, \`isUp\`, \`isLoopback\`, \`supportsMulticast\`, MTU, адреси |

**Матеріал:** [Мережа → Адреси й порти](#10-network/sec-1) · [Мережа → DNS](#10-network/sec-2) · [Мережа → Мережеві інтерфейси](#10-network/sec-4)

### URI

Розберіть \`kv://admin@localhost:7000/db/0?timeout=5s#main\` і надрукуйте кожну частину:

\`\`\`text
scheme=kv userInfo=admin host=localhost port=7000 path=/db/0 query=timeout=5s fragment=main
\`\`\`

Також:

* \`resolve\` і \`relativize\` на двох URI;
* значення параметрів кодуйте через \`URLEncoder.encode(v, UTF_8)\`;
* URL отримуйте лише через \`URI.toURL()\`, без застарілого \`new URL(String)\`.

**Матеріал:** [Мережа → URI](#10-network/sec-3)
`
    },
    {
      title: "Етап 3: TCP",
      content: `
### 3.1. Протокол

Кадр: \`int\` довжина + \`byte\` type + payload.

| type | Команда / відповідь | payload |
| --- | --- | --- |
| 1 | \`GET\` | ключ (UTF-8) |
| 2 | \`PUT\` | \`short\` довжина ключа, ключ, значення (байти) |
| 3 | \`DEL\` | ключ |
| 4 | \`KEYS\` | префікс |
| 100 | \`OK\` | значення або порожньо |
| 101 | \`NOT_FOUND\` | — |
| 102 | \`ERROR\` | повідомлення |

\`FrameCodec\` перетворює кадр на байти і назад:

| Метод | Що робить |
| --- | --- |
| \`static void write(DataOutputStream out, Frame frame)\` | записує кадр у потік |
| \`static Frame read(DataInputStream in)\` | читає один цілий кадр (\`readInt\` + \`readFully\`); якщо потік закрився до початку кадру — \`null\` |
| \`static ByteBuffer encode(Frame frame)\` | повертає буфер з цілим кадром, готовий до читання (після \`flip\`) |
| \`static Optional<Frame> tryDecode(ByteBuffer buf)\` | для NIO: якщо в \`buf\` уже є цілий кадр — забирає його з буфера і повертає; якщо лише частина — нічого не змінює і повертає \`Optional.empty()\` |

Довжина менша за 1 або понад 1 МБ → \`ProtocolException\`, і сервер закриває з'єднання.

**Матеріал:** [TCP → Межі повідомлень](#10-tcp/sec-1)

### 3.2. BlockingServer

* \`ServerSocket\` з \`backlog = 50\`, \`setReuseAddress(true)\`; віртуальний потік на клієнта.
* \`Store\` — \`ConcurrentHashMap<String, byte[]>\`.
* Опції клієнтського сокета: \`setTcpNoDelay(true)\`, \`setSoTimeout(30_000)\` (неактивних відключаємо), \`setKeepAlive(true)\`.
* Ctrl+C: shutdown hook закриває \`ServerSocket\`, що розблоковує \`accept()\`.

**Матеріал:** [TCP → Сервер](#10-tcp/sec-2) · [TCP → Опції сокета](#10-tcp/sec-4)

### 3.3. NioServer

Той самий протокол на **одному** потоці: \`ServerSocketChannel\` + \`Selector\`, \`OP_ACCEPT\`/\`OP_READ\`/\`OP_WRITE\`.

До кожного ключа прикріплений стан з'єднання:

* буфер читання, що накопичує неповні кадри;
* черга буферів на запис.

**Матеріал:** [TCP → Неблокувальний ввід-вивід](#10-tcp/sec-5)

### 3.4. KvClient

\`new KvClient(String host, int port)\` підключається до сервера; кожен метод надсилає один кадр і чекає відповіді.

| Метод | Що робить |
| --- | --- |
| \`Optional<byte[]> get(String key)\` | значення ключа; \`NOT_FOUND\` → \`Optional.empty()\` |
| \`void put(String key, byte[] value)\` | зберігає значення (замінює старе, якщо ключ уже є) |
| \`boolean delete(String key)\` | видаляє ключ; \`true\`, якщо він був |
| \`List<String> keys(String prefix)\` | усі ключі, що починаються з \`prefix\`, за абеткою (\`""\` — усі ключі) |

Синхронні, через один сокет. Обрив з'єднання → одна автоматична спроба перепідключення.

**Матеріал:** [TCP → Клієнт](#10-tcp/sec-3)

### Тести і вимірювання

| Тест / програма | Що перевірити |
| --- | --- |
| \`oversizedFrame()\` | кадр з довжиною 2 МБ → сервер закриває з'єднання, сам продовжує працювати |
| \`partialReads()\` | клієнт надсилає кадр по одному байту з паузою 10 мс, а потім два кадри одним \`write\` — обидва сервери відповідають коректно |
| \`reconnect()\` | після перезапуску сервера наступний \`get\` клієнта успішний |
| \`ServerBench\` (\`main\`) | 1 000 одночасних клієнтів по 100 запитів: таблиця часу і кількості потоків для \`BlockingServer\` на платформних потоках, на віртуальних і для \`NioServer\` |
`
    },
    {
      title: "Етап 4: UDP, пам'ять, серіалізація",
      content: `
### 4.1. Виявлення через UDP

| Компонент | Вимоги |
| --- | --- |
| \`Announcer\` (сервер) | кожні 2 с — датаграма \`KVD 1 <host> <tcp-port>\` на multicast \`230.0.0.1:4446\`; відповідає на broadcast \`WHO_IS_KVD\` на порті 4447 |
| \`Discovery\` (клієнт) | слухає групу до 5 с (\`MulticastSocket.joinGroup\`, \`setSoTimeout\`), повертає перший сервер; запасний варіант — broadcast на \`255.255.255.255:4447\` |
| \`PingService\` | \`DatagramChannel\`: \`PING <id>\` → \`PONG <id>\`; клієнт — 3 спроби з тайм-аутом 300 мс, відповіді з чужим \`id\` ігноруються |

Тест \`truncatedDatagram()\`: датаграма 1000 байтів у \`DatagramPacket\` з буфером 100 — \`getLength()\` дорівнює \`100\`, решта втрачена.

**Матеріал:** [UDP → DatagramSocket](#10-udp/sec-3) · [UDP → Broadcast і multicast](#10-udp/sec-6) · [UDP → Пастки](#10-udp/sec-8)

### 4.2. MappedLog — журнал, відображений у пам'ять

* Кожна операція \`PUT\`/\`DEL\` дописується в \`data/kv.log\` у форматі \`[int len][byte op][key][value]\`.
* Файл відображається через \`FileChannel.map(READ_WRITE, 0, size)\`; при заповненні — розширюється вдвічі й відображається заново.
* Після кожного запису — \`force()\`.
* При старті сервер відтворює стан, читаючи журнал до першого нульового \`len\`.
* Варіант на \`MemorySegment\`: \`channel.map(READ_WRITE, 0, size, arena)\` в \`Arena.ofShared()\`, запис через \`segment.set(ValueLayout.JAVA_INT_UNALIGNED, offset, v)\`.

Тест \`replay()\`: записати 1000 операцій, закрити, відкрити заново — стан однаковий.

**Матеріал:** [Файли, відображені в пам'ять → MappedByteBuffer](#10-memory-mapped-files/sec-1) · [Файли, відображені в пам'ять → MemorySegment](#10-memory-mapped-files/sec-2)

### 4.3. SharedCounter — спільна пам'ять

Два **процеси** відображають той самий файл \`stats.bin\` на 16 байтів:

* сервер збільшує лічильник запитів;
* утиліта \`kvstat\` раз на секунду читає й друкує його.

Атомарність — \`VarHandle\` над \`MemorySegment\` (\`getAndAdd\`) або \`ByteBuffer\` + \`FileLock\`.

Перевірка \`SharedCounterCheck\` (\`main\`): запускає 2 дочірні процеси по 100 000 інкрементів і друкує підсумок — двічі, з наївними \`getInt\`/\`putInt\` і з атомарним варіантом:

\`\`\`text
naive:  131072 (expected 200000)
atomic: 200000 (expected 200000)
\`\`\`

**Матеріал:** [Файли, відображені в пам'ять → Спільна пам'ять](#10-memory-mapped-files/sec-3) · [Синхронізація → VarHandle](#12-introduction/sec-5-h3)

### 4.4. JSON через Jackson

* \`sealed interface Value permits Text, Num, ListValue\` з \`@JsonTypeInfo(use = NAME, property = "type")\` і \`@JsonSubTypes\`: \`{"type":"text","value":"Ann"}\` ↔ \`new Text("Ann")\`.
* \`Snapshots.save/load\` — знімок сховища в \`snapshot.json\`: \`INDENT_OUTPUT\`, дати як ISO-рядки (\`JavaTimeModule\`, вимкнений \`WRITE_DATES_AS_TIMESTAMPS\`). Великий знімок пишіть **потоково** через \`JsonGenerator\`.
* \`Config\` з \`kvd.json\`: невідоме поле → помилка (\`FAIL_ON_UNKNOWN_PROPERTIES = true\`), відсутнє обов'язкове → \`@JsonProperty(required = true)\`.

**Матеріал:** [Серіалізація → Jackson](#10-serialization/sec-1) · [Серіалізація → Поліморфізм](#10-serialization/sec-1-h4)

### 4.5. JSON через Gson

Те саме для \`Value\` — через \`RuntimeTypeAdapterFactory\` або власний \`TypeAdapter\`. Тест: обидві бібліотеки дають однаковий JSON для одного й того самого значення.

**Матеріал:** [Серіалізація → Gson](#10-serialization/sec-2)

### 4.6. Вбудована серіалізація Java

* \`Store.exportBinary\` через \`ObjectOutputStream\`; поле кешу — \`transient\`, \`serialVersionUID\` — явно.
* \`ObjectInputFilter\`: дозволені лише ваші класи і \`java.lang.*\`.
* Тест \`filterRejectsForeignClass()\`: потік із серіалізованим \`java.util.Date\` → \`InvalidClassException\`.

Закомітьте, позначте тегом \`lab22\` і запуште.

**Матеріал:** [Серіалізація → Вбудована серіалізація Java](#10-serialization/sec-3)
`
    }
  ]
};
