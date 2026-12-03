---
title: Lab 22: Inter-Process Communication — a Networked Key-Value Store
description: Child processes, stdin/stdout pipes, deadlocks on streams, process pipelines and ProcessHandle; addresses, DNS, URIs and network interfaces; a framed binary protocol over TCP, a thread-per-client server and a non-blocking Selector server, socket options; server discovery via UDP multicast and broadcast with retries; a log in a memory-mapped file and memory shared between processes; Jackson serialization with polymorphism, Gson and built-in Java serialization.
---

## Before You Start

You will write a mini-Redis: a server `kvd` that stores key-value pairs, accepts commands over TCP, announces itself on the network over UDP and survives a restart thanks to a log in a memory-mapped file. The client `kv` finds the server by itself.

```text
kvd   --port 7000 --data ./data          # the server
kv    put user:1 '{"type":"text","value":"Ann"}'
kv    get user:1
kv    keys user:
```

```text
src/main/java/pl/mini/kv/
├── proc/     Workers, Pipelines, ProcInfo
├── net/      NetInfo
├── proto/    Frame, FrameCodec, Command, Response
├── server/   BlockingServer, NioServer, Store
├── client/   KvClient, Discovery
├── udp/      Announcer, PingService
├── storage/  MappedLog, SharedCounter
└── json/     Value, Snapshots, Config
```

### Rules

* Every socket, channel, `Selector`, process and `Arena` is closed deterministically.
* The protocol is **binary** (stage 3); JSON is used only in values and snapshots (stage 4).
* All tests of the networking part run on `localhost`. Scanning other people's hosts is forbidden.

## A Quick Theory Recap

```java
Process p = new ProcessBuilder("java", "-version").redirectErrorStream(true).start();
String out = new String(p.getInputStream().readAllBytes());
int code = p.waitFor();
```

```text
frame: [int length][byte type][payload: length-1 bytes]
TCP is a stream of bytes, not of messages: one read() may return half a frame or two frames.
```

```java
try (var socket = new MulticastSocket(4446)) {
    socket.joinGroup(new InetSocketAddress(GROUP, 0), NetworkInterface.getByName("lo"));
    socket.receive(packet);
}
```

## Stage 1: Processes and Pipes

### 1.1. Workers — a Child from the Same Program

`kvd --worker` is the mode for "heavy" computation in a separate process:

| Input (stdin) | Output (stdout) |
| --- | --- |
| `HASH <text>` | `<sha-256 hex>` |

The parent process is the `Workers` class: `String hash(String text)` sends `HASH <text>` to the child and returns its answer — the SHA-256 of the text's UTF-8 bytes in hex. How it works:

1. starts the child with **the same** JVM command: `ProcessHandle.current().info().command()` + `-cp` from `System.getProperty("java.class.path")`;
2. writes requests into `getOutputStream()`, reads the answers from `getInputStream()`;
3. redirects the child's stderr into a file (`redirectError`);
4. after the last request closes the child's stdin and waits with `waitFor()`.

**Reading:** [Processes and Pipes → Parent and Child in One Program](#10-processes-pipes/sec-2) · [Processes and Pipes → Standard Streams as Pipes](#10-processes-pipes/sec-1-h0)

### 1.2. A Deadlock and Its Fix

1. Add a `kvd --worker --noisy` mode: before each answer the child writes 1 MB to stderr.
2. A parent without `redirectError` reads only stdout — both processes hang. A `deadlock()` test captures this with `waitFor(3, SECONDS) == false` and destroys the child forcibly.
3. Fix it in two ways — a test for each:
   * a separate thread draining stderr;
   * `redirectError(Redirect.DISCARD)` or into a file.

**Reading:** [Processes and Pipes → End of Data and Deadlocks](#10-processes-pipes/sec-1-h1)

### 1.3. Pipelines and ProcessHandle

* `ProcessBuilder.startPipeline(...)` of three processes: (Linux/macOS) `cat access.log | grep GET | wc -l`; (Windows) three copies of your program in the `--emit`, `--filter`, `--count` modes. Print the exit code of the last one.
* `ProcInfo` prints the PID, command, start time and CPU time of the current process and all its descendants (`descendants()`).
* `onExit().thenAccept(...)` reports when a child exits.

Bonus: a named pipe (`mkfifo` on Linux or `\\.\pipe\kv` on Windows via `RandomAccessFile`).

**Reading:** [Processes and Pipes → Process Pipelines](#10-processes-pipes/sec-2-h0) · [Processes and Pipes → ProcessHandle](#10-processes-pipes/sec-2-h1)

## Stage 2: Networking

`NetInfo` is a diagnostic tool. It prints:

| Section | What |
| --- | --- |
| DNS | `InetAddress.getAllByName("localhost")`, `getByName("example.com")` (all IPv4/IPv6 addresses), `getCanonicalHostName()` |
| DNS timing | the time of the first and of a repeated resolution of the same name (`System.nanoTime()`) |
| special addresses | `getLoopbackAddress()`, `getLocalHost()`, `0.0.0.0` |
| interfaces | `NetworkInterface.networkInterfaces()`: name, `isUp`, `isLoopback`, `supportsMulticast`, MTU, addresses |

**Reading:** [Network → Addresses and Ports](#10-network/sec-1) · [Network → DNS](#10-network/sec-2) · [Network Interfaces](#10-network/sec-4)

### URI

Split `kv://admin@localhost:7000/db/0?timeout=5s#main` and print every part:

```text
scheme=kv userInfo=admin host=localhost port=7000 path=/db/0 query=timeout=5s fragment=main
```

Also:

* `resolve` and `relativize` on two URIs;
* encode parameter values with `URLEncoder.encode(v, UTF_8)`;
* get URLs only via `URI.toURL()`, without the deprecated `new URL(String)`.

**Reading:** [Network → URI](#10-network/sec-3)

## Stage 3: TCP

### 3.1. The Protocol

A frame: an `int` length + a `byte` type + the payload.

| type | Command / response | payload |
| --- | --- | --- |
| 1 | `GET` | the key (UTF-8) |
| 2 | `PUT` | a `short` key length, the key, the value (bytes) |
| 3 | `DEL` | the key |
| 4 | `KEYS` | a prefix |
| 100 | `OK` | the value or empty |
| 101 | `NOT_FOUND` | — |
| 102 | `ERROR` | a message |

`FrameCodec` turns a frame into bytes and back:

| Method | What it does |
| --- | --- |
| `static void write(DataOutputStream out, Frame frame)` | writes the frame to the stream |
| `static Frame read(DataInputStream in)` | reads one whole frame (`readInt` + `readFully`); if the stream ended before a frame started — `null` |
| `static ByteBuffer encode(Frame frame)` | returns a buffer with the whole frame, ready for reading (flipped) |
| `static Optional<Frame> tryDecode(ByteBuffer buf)` | for NIO: if `buf` already holds a whole frame, takes it out of the buffer and returns it; if only part of one — changes nothing and returns `Optional.empty()` |

A length below 1 or over 1 MB → `ProtocolException`, and the server closes the connection.

**Reading:** [TCP → Message Boundaries](#10-tcp/sec-1)

### 3.2. BlockingServer

* A `ServerSocket` with `backlog = 50`, `setReuseAddress(true)`; a virtual thread per client.
* `Store` — a `ConcurrentHashMap<String, byte[]>`.
* Client socket options: `setTcpNoDelay(true)`, `setSoTimeout(30_000)` (idle clients are disconnected), `setKeepAlive(true)`.
* Ctrl+C: a shutdown hook closes the `ServerSocket`, which unblocks `accept()`.

**Reading:** [TCP → The Server](#10-tcp/sec-2) · [TCP → Socket Options](#10-tcp/sec-4)

### 3.3. NioServer

The same protocol on **a single** thread: `ServerSocketChannel` + `Selector`, `OP_ACCEPT`/`OP_READ`/`OP_WRITE`.

Every key carries the connection state:

* a read buffer that accumulates incomplete frames;
* a queue of buffers to write.

**Reading:** [TCP → Non-Blocking I/O](#10-tcp/sec-5)

### 3.4. KvClient

`new KvClient(String host, int port)` connects to the server; each method sends one frame and waits for the answer.

| Method | What it does |
| --- | --- |
| `Optional<byte[]> get(String key)` | the key's value; `NOT_FOUND` → `Optional.empty()` |
| `void put(String key, byte[] value)` | stores the value (replacing the old one if the key exists) |
| `boolean delete(String key)` | deletes the key; `true` if it was there |
| `List<String> keys(String prefix)` | all keys starting with `prefix`, in alphabetical order (`""` — all keys) |

Synchronous, over one socket. A dropped connection → one automatic reconnect attempt.

**Reading:** [TCP → The Client](#10-tcp/sec-3)

### Tests and Measurements

| Test / program | What to check |
| --- | --- |
| `oversizedFrame()` | a frame with a 2 MB length → the server closes the connection and keeps running |
| `partialReads()` | the client sends a frame one byte at a time with a 10 ms pause, then two frames in one `write` — both servers answer correctly |
| `reconnect()` | after a server restart the client's next `get` succeeds |
| `ServerBench` (`main`) | 1,000 concurrent clients with 100 requests each: a table of time and thread count for `BlockingServer` on platform threads, on virtual threads, and for `NioServer` |

## Stage 4: UDP, Memory, Serialization

### 4.1. Discovery over UDP

| Component | Requirements |
| --- | --- |
| `Announcer` (server) | every 2 s — a `KVD 1 <host> <tcp-port>` datagram to the multicast `230.0.0.1:4446`; answers the `WHO_IS_KVD` broadcast on port 4447 |
| `Discovery` (client) | listens to the group for up to 5 s (`MulticastSocket.joinGroup`, `setSoTimeout`), returns the first server; the fallback is a broadcast to `255.255.255.255:4447` |
| `PingService` | `DatagramChannel`: `PING <id>` → `PONG <id>`; the client makes 3 attempts with a 300 ms timeout, answers with someone else's `id` are ignored |

A `truncatedDatagram()` test: a 1000-byte datagram into a `DatagramPacket` with a 100-byte buffer — `getLength()` is `100`, the rest is lost.

**Reading:** [UDP → DatagramSocket](#10-udp/sec-3) · [UDP → Broadcast and Multicast](#10-udp/sec-6) · [UDP → Pitfalls](#10-udp/sec-8)

### 4.2. MappedLog — a Memory-Mapped Log

* Every `PUT`/`DEL` operation is appended to `data/kv.log` in the `[int len][byte op][key][value]` format.
* The file is mapped with `FileChannel.map(READ_WRITE, 0, size)`; when full, it doubles and is mapped again.
* `force()` after every write.
* On startup the server replays the state, reading the log up to the first zero `len`.
* A `MemorySegment` variant: `channel.map(READ_WRITE, 0, size, arena)` in an `Arena.ofShared()`, writing via `segment.set(ValueLayout.JAVA_INT_UNALIGNED, offset, v)`.

A `replay()` test: write 1000 operations, close, reopen — the state is the same.

**Reading:** [Memory-Mapped Files → MappedByteBuffer](#10-memory-mapped-files/sec-1) · [Memory-Mapped Files → MemorySegment](#10-memory-mapped-files/sec-2)

### 4.3. SharedCounter — Shared Memory

Two **processes** map the same 16-byte file `stats.bin`:

* the server increments the request counter;
* the `kvstat` tool reads and prints it once a second.

Atomicity — a `VarHandle` over a `MemorySegment` (`getAndAdd`) or a `ByteBuffer` + `FileLock`.

A `SharedCounterCheck` program (`main`): starts 2 child processes with 100,000 increments each and prints the total — twice, with naive `getInt`/`putInt` and with the atomic variant:

```text
naive:  131072 (expected 200000)
atomic: 200000 (expected 200000)
```

**Reading:** [Memory-Mapped Files → Shared Memory](#10-memory-mapped-files/sec-3) · [Synchronization → VarHandle](#12-introduction/sec-5-h3)

### 4.4. JSON with Jackson

* `sealed interface Value permits Text, Num, ListValue` with `@JsonTypeInfo(use = NAME, property = "type")` and `@JsonSubTypes`: `{"type":"text","value":"Ann"}` ↔ `new Text("Ann")`.
* `Snapshots.save/load` — a store snapshot in `snapshot.json`: `INDENT_OUTPUT`, dates as ISO strings (`JavaTimeModule`, `WRITE_DATES_AS_TIMESTAMPS` disabled). Write a large snapshot **as a stream** with a `JsonGenerator`.
* `Config` from `kvd.json`: an unknown field → an error (`FAIL_ON_UNKNOWN_PROPERTIES = true`), a missing required one → `@JsonProperty(required = true)`.

**Reading:** [Serialization → Jackson](#10-serialization/sec-1) · [Serialization → Polymorphism](#10-serialization/sec-1-h4)

### 4.5. JSON with Gson

The same for `Value` — with a `RuntimeTypeAdapterFactory` or your own `TypeAdapter`. A test: both libraries produce the same JSON for the same value.

**Reading:** [Serialization → Gson](#10-serialization/sec-2)

### 4.6. Built-in Java Serialization

* `Store.exportBinary` via `ObjectOutputStream`; the cache field is `transient`, `serialVersionUID` is explicit.
* An `ObjectInputFilter`: only your classes and `java.lang.*` are allowed.
* A `filterRejectsForeignClass()` test: a stream with a serialized `java.util.Date` → `InvalidClassException`.

Commit, tag it `lab22` and push.

**Reading:** [Serialization → Built-in Java Serialization](#10-serialization/sec-3)
