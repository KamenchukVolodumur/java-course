---
title: Lab 22: Inter-Process Communication — a Networked Key-Value Store
description: Child processes, stdin/stdout pipes, deadlocks on streams, process pipelines and ProcessHandle; addresses, DNS, URIs and network interfaces; a framed binary protocol over TCP, a thread-per-client server and a non-blocking Selector server, socket options; server discovery via UDP multicast and broadcast with retries; a log in a memory-mapped file and memory shared between processes; Jackson serialization with polymorphism, Gson and built-in Java serialization.
---

## Before You Start

> [!NOTE]
> **Lectures:** 10.1 "Overview", 10.2 "Processes and Pipes", 10.3 "Networking", 10.4 "TCP", 10.5 "UDP", 10.6 "Memory-Mapped Files", 10.7 "Serialization" · **Time:** 3 h · **Points:** 10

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

## Stage 1: Processes and Pipes (2 pts)

### Workers — a Child from the Same Program

* `kvd --worker` is a mode in which the process reads lines from stdin (`HASH <text>`) and answers on stdout (`<sha-256 hex>`) — "heavy" computation in a separate process.
* The parent starts the child with **the same** JVM command: `ProcessHandle.current().info().command()` + `-cp` with `System.getProperty("java.class.path")`. It writes requests to `getOutputStream()`, reads answers from `getInputStream()`, and redirects the child's stderr to a file (`redirectError`).
* ❓ Reproduce a **deadlock**: the child writes 1 MB to stderr while the parent reads only stdout. Explain why both hang (the pipe buffer size) and fix it in two ways: a separate thread for stderr and `redirectError(Redirect.DISCARD)`/to a file.
* ❓ What happens if the parent does not close the child's stdin while the child reads until the end of the stream?

### Pipelines and ProcessHandle

* `ProcessBuilder.startPipeline(...)` of three processes: (Linux/macOS) `cat access.log | grep GET | wc -l`; (Windows) three copies of your program in the `--emit`, `--filter`, `--count` modes. Get the exit code of the last one.
* `ProcInfo` prints the PID, command, start time and CPU time of the current process and all its descendants (`descendants()`), and `onExit().thenAccept(...)` reports when a child exits.
* Bonus: a named pipe (`mkfifo` on Linux or `\\.\pipe\kv` on Windows via `RandomAccessFile`).

## Stage 2: Networking (1 pt)

`NetInfo` is a diagnostic utility:

* `InetAddress.getAllByName("localhost")`, `getByName("example.com")` (DNS, all IPv4/IPv6 addresses), reverse lookup with `getCanonicalHostName()`; the resolution time of the first and a repeated lookup — ❓ why is the second faster (the JVM's DNS cache)?
* The differences between `getLoopbackAddress()`, `getLocalHost()` and the `0.0.0.0` (wildcard) address for a server socket.
* A list of network interfaces (`NetworkInterface.networkInterfaces()`): name, `isUp`, `isLoopback`, `supportsMulticast`, MTU, addresses.
* URI: split `kv://admin@localhost:7000/db/0?timeout=5s#main` into its parts; `resolve`/`relativize`; encode parameter values with `URLEncoder.encode(v, UTF_8)`. ❓ How does a URI differ from a URL and why is the `new URL(String)` constructor deprecated?

## Stage 3: TCP (3 pts)

### The Protocol

| type | Command / response | payload |
| --- | --- | --- |
| 1 | `GET` | key (UTF-8) |
| 2 | `PUT` | `short` key length, key, value (bytes) |
| 3 | `DEL` | key |
| 4 | `KEYS` | prefix |
| 100 | `OK` | value or empty |
| 101 | `NOT_FOUND` | — |
| 102 | `ERROR` | message |

* `FrameCodec` reads a frame from a `DataInputStream` (`readInt` + `readFully`) and from a `ByteBuffer` (for NIO). The maximum frame length is 1 MB; larger → `ProtocolException` and the connection is closed. ❓ Why is the server vulnerable without this limit?

### BlockingServer

* A `ServerSocket` with `backlog = 50`, `setReuseAddress(true)`, a (virtual) thread per client. `Store` is a `ConcurrentHashMap<String, byte[]>`.
* Client socket options: `setTcpNoDelay(true)` (❓ what is Nagle's algorithm and why does it hurt a request-response protocol?), `setSoTimeout(30_000)` — idle clients are disconnected, `setKeepAlive(true)`.
* Graceful shutdown: on Ctrl+C (a shutdown hook) `kvd` closes the `ServerSocket`, which unblocks `accept()`.

### NioServer

* The same protocol on **one** thread: `ServerSocketChannel` + `Selector`, `OP_ACCEPT`/`OP_READ`/`OP_WRITE`. Each key has a connection state attached: a read buffer that accumulates incomplete frames and a queue of buffers to write.
* **Partial-read test:** the client sends a frame one byte at a time with a 10 ms pause, and then two frames in a single `write`. The server must respond correctly in both cases.
* ❓ Compare 1,000 concurrent clients on `BlockingServer` (platform threads), on `BlockingServer` (virtual threads) and on `NioServer`. Which would you choose today and why?

### KvClient

* `Optional<byte[]> get(String key)`, `void put(String key, byte[] value)`, `boolean delete(String)`, `List<String> keys(String prefix)` — synchronous, over one socket. A dropped connection → one automatic reconnect attempt.

## Stage 4: UDP, Memory, Serialization (4 pts)

### Discovery over UDP

* `Announcer`: every 2 s the server sends the datagram `KVD 1 <host> <tcp-port>` to the multicast group `230.0.0.1:4446`; it also answers a broadcast request `WHO_IS_KVD` on port 4447.
* `Discovery` in the client: listens to the group for up to 5 s (`MulticastSocket.joinGroup`, `setSoTimeout`) and returns the first server found; the fallback is a broadcast to `255.255.255.255:4447`.
* `PingService` on a `DatagramChannel`: `PING <id>` → `PONG <id>`. The client makes 3 attempts with a 300 ms timeout and ignores answers with a foreign `id` (late duplicates).
* ❓ UDP traps: what happens to a 70 KB datagram? What happens if the `DatagramPacket` buffer is smaller than the datagram? Why are order and delivery not guaranteed, and why was TCP still chosen for `kv`?

### MappedLog — a Log in a Memory-Mapped File

* Every `PUT`/`DEL` operation is appended to `data/kv.log` in the format `[int len][byte op][key][value]`. The file is mapped with `FileChannel.map(READ_WRITE, 0, size)`; when full, it is doubled and mapped again.
* On startup the server replays the state by reading the log up to the first zero `len`.
* A `MemorySegment` variant: `channel.map(READ_WRITE, 0, size, arena)` in an `Arena.ofShared()` — writes via `segment.set(ValueLayout.JAVA_INT_UNALIGNED, offset, v)`. ❓ How is `MemorySegment` better than `MappedByteBuffer` (size > 2 GB, deterministic release)?
* ❓ What does `force()` guarantee and what is lost on a sudden power failure without it?

### SharedCounter — Shared Memory

* Two **processes** map the same 16-byte file `stats.bin`: the server increments a request counter, and the `kvstat` utility reads and prints it once per second. For atomicity use a `VarHandle` over a `MemorySegment` (`getAndAdd`) or a `ByteBuffer` + `FileLock`. ❓ Why can plain `getInt`/`putInt` from two processes lose updates?

### Serialization

* Values are JSON: `sealed interface Value permits Text, Num, ListValue` with the Jackson annotations `@JsonTypeInfo(use = NAME, property = "type")` and `@JsonSubTypes`. `{"type":"text","value":"Ann"}` ↔ `new Text("Ann")`.
* `Snapshots.save/load` — a snapshot of the whole store in `snapshot.json` through an `ObjectMapper` with `INDENT_OUTPUT`, dates as ISO strings (`JavaTimeModule`, `WRITE_DATES_AS_TIMESTAMPS` disabled). Write a large snapshot **in streaming mode** with `JsonGenerator`, without building a tree in memory.
* `Config` is read from `kvd.json`; an unknown field → an error (`FAIL_ON_UNKNOWN_PROPERTIES = true`), a missing required one → `@JsonProperty(required = true)`.
* Do the same for `Value` with **Gson** (with `RuntimeTypeAdapterFactory` or your own `TypeAdapter`) and compare the amount of code.
* Built-in Java serialization: `Store` has an `exportBinary` method using `ObjectOutputStream`; the cache field is `transient`, `serialVersionUID` is set explicitly. Enable an `ObjectInputFilter` (only your classes and `java.lang.*` are allowed). ❓ Why is built-in deserialization of data from the network dangerous, and why do modern applications choose JSON/Protobuf?

Commit, tag it `lab22` and push.
