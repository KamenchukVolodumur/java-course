export const lab22 = {
  id: "Lab22",
  title: "Лабораторна 22: Міжпроцесна взаємодія — мережеве key-value сховище",
  description: "Дочірні процеси, канали stdin/stdout, взаємні блокування на потоках, конвеєри процесів і ProcessHandle; адреси, DNS, URI і мережеві інтерфейси; бінарний протокол із кадруванням поверх TCP, сервер з потоком на клієнта й неблокувальний сервер на Selector, опції сокетів; виявлення сервера через UDP multicast і broadcast з повторними спробами; журнал у файлі, відображеному в пам'ять, і спільна пам'ять між процесами; серіалізація Jackson з поліморфізмом, Gson і вбудована серіалізація Java.",
  sections: [
    {
      title: "Перед початком",
      content: `
> [!NOTE]
> **Лекції:** 10.1 «Огляд», 10.2 «Процеси і канали», 10.3 «Мережа», 10.4 «TCP», 10.5 «UDP», 10.6 «Файли, відображені в пам'ять», 10.7 «Серіалізація» · **Час:** 3 год · **Бали:** 10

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
      title: "Етап 1: Процеси й канали (2 б.)",
      content: `
### Workers — дитина з тієї ж програми

* \`kvd --worker\` — режим, у якому процес читає рядки зі stdin (\`HASH <текст>\`) і відповідає в stdout (\`<sha-256 hex>\`) — «важкі» обчислення в окремому процесі.
* Батько запускає дитину **тією самою** командою JVM: \`ProcessHandle.current().info().command()\` + \`-cp\` з \`System.getProperty("java.class.path")\`. Пише запити в \`getOutputStream()\`, читає відповіді з \`getInputStream()\`, stderr дитини перенаправляє у файл (\`redirectError\`).
* ❓ Відтворіть **взаємне блокування**: дитина пише в stderr 1 МБ, а батько читає лише stdout. Поясніть, чому обидва зависають (розмір буфера каналу), і виправте двома способами: окремим потоком для stderr і \`redirectError(Redirect.DISCARD)\`/у файл.
* ❓ Що станеться, якщо батько не закриє stdin дитини, а дитина читає до кінця потоку?

### Pipelines і ProcessHandle

* \`ProcessBuilder.startPipeline(...)\` з трьох процесів: (Linux/macOS) \`cat access.log | grep GET | wc -l\`; (Windows) три копії вашої програми в режимах \`--emit\`, \`--filter\`, \`--count\`. Отримайте код завершення останнього.
* \`ProcInfo\` друкує PID, команду, час старту, CPU-час поточного процесу і всіх нащадків (\`descendants()\`), а \`onExit().thenAccept(...)\` повідомляє про завершення дитини.
* Бонус: іменований канал (\`mkfifo\` на Linux або \`\\\\.\\pipe\\kv\` на Windows через \`RandomAccessFile\`).
`
    },
    {
      title: "Етап 2: Мережа (1 б.)",
      content: `
\`NetInfo\` — діагностична утиліта:

* \`InetAddress.getAllByName("localhost")\`, \`getByName("example.com")\` (DNS, усі IPv4/IPv6-адреси), зворотний пошук \`getCanonicalHostName()\`; час розв'язання першого і повторного запиту — ❓ чому другий швидший (кеш DNS у JVM)?
* Відмінності \`getLoopbackAddress()\`, \`getLocalHost()\` і адреси \`0.0.0.0\` (wildcard) для серверного сокета.
* Перелік мережевих інтерфейсів (\`NetworkInterface.networkInterfaces()\`): ім'я, \`isUp\`, \`isLoopback\`, \`supportsMulticast\`, MTU, адреси.
* URI: розберіть \`kv://admin@localhost:7000/db/0?timeout=5s#main\` на частини; \`resolve\`/\`relativize\`; кодування значень параметрів через \`URLEncoder.encode(v, UTF_8)\`. ❓ Чим URI відрізняється від URL і чому конструктор \`new URL(String)\` застарів?
`
    },
    {
      title: "Етап 3: TCP (3 б.)",
      content: `
### Протокол

| type | Команда / відповідь | payload |
| --- | --- | --- |
| 1 | \`GET\` | ключ (UTF-8) |
| 2 | \`PUT\` | \`short\` довжина ключа, ключ, значення (байти) |
| 3 | \`DEL\` | ключ |
| 4 | \`KEYS\` | префікс |
| 100 | \`OK\` | значення або порожньо |
| 101 | \`NOT_FOUND\` | — |
| 102 | \`ERROR\` | повідомлення |

* \`FrameCodec\` читає кадр з \`DataInputStream\` (\`readInt\` + \`readFully\`) і з \`ByteBuffer\` (для NIO). Максимальна довжина кадру — 1 МБ; більше → \`ProtocolException\` і закриття з'єднання. ❓ Чому без цього обмеження сервер вразливий?

### BlockingServer

* \`ServerSocket\` з \`backlog = 50\`, \`setReuseAddress(true)\`, потік (віртуальний) на клієнта. \`Store\` — \`ConcurrentHashMap<String, byte[]>\`.
* Опції клієнтського сокета: \`setTcpNoDelay(true)\` (❓ що таке алгоритм Нейгла і чому він шкодить протоколу «запит-відповідь»?), \`setSoTimeout(30_000)\` — неактивних клієнтів відключаємо, \`setKeepAlive(true)\`.
* Коректне завершення: \`kvd\` за Ctrl+C (shutdown hook) закриває \`ServerSocket\`, що розблоковує \`accept()\`.

### NioServer

* Той самий протокол на **одному** потоці: \`ServerSocketChannel\` + \`Selector\`, \`OP_ACCEPT\`/\`OP_READ\`/\`OP_WRITE\`. До кожного ключа прикріплений стан з'єднання: буфер читання, що накопичує неповні кадри, і черга буферів на запис.
* **Тест часткових читань:** клієнт надсилає кадр по одному байту з паузою 10 мс, а потім два кадри одним \`write\`. Сервер мусить відповісти коректно в обох випадках.
* ❓ Порівняйте: 1 000 одночасних клієнтів на \`BlockingServer\` (платформні потоки), на \`BlockingServer\` (віртуальні потоки) і на \`NioServer\`. Що з цього ви обрали б сьогодні і чому?

### KvClient

* \`Optional<byte[]> get(String key)\`, \`void put(String key, byte[] value)\`, \`boolean delete(String)\`, \`List<String> keys(String prefix)\` — синхронні, через один сокет. Обрив з'єднання → одна автоматична спроба перепідключення.
`
    },
    {
      title: "Етап 4: UDP, пам'ять, серіалізація (4 б.)",
      content: `
### Виявлення через UDP

* \`Announcer\`: сервер кожні 2 с надсилає на multicast-групу \`230.0.0.1:4446\` датаграму \`KVD 1 <host> <tcp-port>\`; також відповідає на broadcast-запит \`WHO_IS_KVD\` на порті 4447.
* \`Discovery\` у клієнті: слухає групу до 5 с (\`MulticastSocket.joinGroup\`, \`setSoTimeout\`) і повертає перший знайдений сервер; запасний варіант — broadcast на \`255.255.255.255:4447\`.
* \`PingService\` на \`DatagramChannel\`: \`PING <id>\` → \`PONG <id>\`. Клієнт робить 3 спроби з тайм-аутом 300 мс і ігнорує відповіді з чужим \`id\` (запізнілі дублікати).
* ❓ Пастки UDP: що буде з датаграмою 70 КБ? Що станеться, якщо буфер \`DatagramPacket\` менший за датаграму? Чому порядок і доставка не гарантовані і чому для \`kv\` все одно обрано TCP?

### MappedLog — журнал у файлі, відображеному в пам'ять

* Кожна операція \`PUT\`/\`DEL\` дописується в \`data/kv.log\` формату \`[int len][byte op][key][value]\`. Файл відображається через \`FileChannel.map(READ_WRITE, 0, size)\`; при заповненні — розширюється вдвічі й відображається заново.
* При старті сервер відтворює стан, читаючи журнал до першого нульового \`len\`.
* Варіант на \`MemorySegment\`: \`channel.map(READ_WRITE, 0, size, arena)\` у \`Arena.ofShared()\` — запис через \`segment.set(ValueLayout.JAVA_INT_UNALIGNED, offset, v)\`. ❓ Чим \`MemorySegment\` кращий за \`MappedByteBuffer\` (розмір > 2 ГБ, детерміноване звільнення)?
* ❓ Що гарантує \`force()\` і що втратиться при раптовому вимкненні живлення без нього?

### SharedCounter — спільна пам'ять

* Два **процеси** відображають той самий файл \`stats.bin\` на 16 байтів: сервер збільшує лічильник запитів, а утиліта \`kvstat\` раз на секунду читає й друкує його. Для атомарності використайте \`VarHandle\` над \`MemorySegment\` (\`getAndAdd\`) або \`ByteBuffer\` + \`FileLock\`. ❓ Чому звичайні \`getInt\`/\`putInt\` з двох процесів можуть загубити оновлення?

### Серіалізація

* Значення — JSON: \`sealed interface Value permits Text, Num, ListValue\` з Jackson-анотаціями \`@JsonTypeInfo(use = NAME, property = "type")\` і \`@JsonSubTypes\`. \`{"type":"text","value":"Ann"}\` ↔ \`new Text("Ann")\`.
* \`Snapshots.save/load\` — знімок усього сховища в \`snapshot.json\` через \`ObjectMapper\` з \`INDENT_OUTPUT\`, дати як ISO-рядки (\`JavaTimeModule\`, вимкнений \`WRITE_DATES_AS_TIMESTAMPS\`). Великий знімок пишіть **потоково** через \`JsonGenerator\`, не будуючи дерево в пам'яті.
* \`Config\` читається з \`kvd.json\`; невідоме поле → помилка (\`FAIL_ON_UNKNOWN_PROPERTIES = true\`), відсутнє обов'язкове → \`@JsonProperty(required = true)\`.
* Зробіть те саме для \`Value\` через **Gson** (з \`RuntimeTypeAdapterFactory\` або власним \`TypeAdapter\`) і порівняйте обсяг коду.
* Вбудована серіалізація Java: \`Store\` має метод \`exportBinary\` через \`ObjectOutputStream\`; поле кешу — \`transient\`, \`serialVersionUID\` задано явно. Увімкніть \`ObjectInputFilter\` (дозволені лише ваші класи і \`java.lang.*\`). ❓ Чому вбудована десеріалізація даних з мережі небезпечна і чому сучасні застосунки обирають JSON/Protobuf?

Закомітьте, позначте тегом \`lab22\` і запуште.
`
    }
  ],
  quiz: [
    {
      question: "Батько читає лише stdout дочірнього процесу, а дитина пише багато даних у stderr. Що станеться?",
      options: [
        "Дані stderr загубляться, але все працюватиме",
        "Буфер каналу stderr заповниться, дитина заблокується на записі, а батько — на читанні stdout: взаємне блокування",
        "JVM автоматично перенаправить stderr у файл",
        "Дитина отримає SIGPIPE і завершиться"
      ],
      answer: 1,
      explanation: "Канали мають обмежений буфер; обидва потоки треба читати паралельно або перенаправити."
    },
    {
      question: "Чому в TCP-протоколі потрібне кадрування (довжина перед повідомленням)?",
      options: [
        "TCP вимагає заголовок довжини",
        "TCP передає неперервний потік байтів без меж повідомлень: один read може повернути частину кадру або кілька кадрів",
        "Щоб зашифрувати дані",
        "Без нього не працює TCP_NODELAY"
      ],
      answer: 1,
      explanation: "Межі повідомлень відновлює прикладний протокол — довжиною, роздільником або фіксованим розміром."
    },
    {
      question: "Що станеться, якщо буфер DatagramPacket менший за отриману датаграму?",
      options: [
        "Датаграма прийде частинами в кількох receive",
        "Зайві байти буде мовчки відкинуто: UDP не має потоку, датаграма отримується цілком або обрізається",
        "Буде кинуто BufferOverflowException",
        "Відправник повторить датаграму"
      ],
      answer: 1,
      explanation: "UDP зберігає межі повідомлень, але не дробить їх для отримувача; буфер треба брати з запасом (до 65 507 байтів)."
    }
  ]
};
