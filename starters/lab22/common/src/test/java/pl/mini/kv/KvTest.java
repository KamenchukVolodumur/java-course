package pl.mini.kv;

import com.fasterxml.jackson.databind.JsonMappingException;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.io.TempDir;
import pl.mini.kv.client.KvClient;
import pl.mini.kv.json.Config;
import pl.mini.kv.json.GsonValues;
import pl.mini.kv.json.Snapshots;
import pl.mini.kv.json.Value;
import pl.mini.kv.proc.Workers;
import pl.mini.kv.proto.Command;
import pl.mini.kv.proto.Frame;
import pl.mini.kv.proto.FrameCodec;
import pl.mini.kv.proto.Response;
import pl.mini.kv.server.BlockingServer;
import pl.mini.kv.server.NioServer;
import pl.mini.kv.server.Store;
import pl.mini.kv.storage.MappedLog;
import pl.mini.kv.storage.SharedCounter;
import pl.mini.kv.udp.PingService;

import java.io.*;
import java.net.DatagramSocket;
import java.net.ProtocolException;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

@Timeout(30)
class KvTest {

    private static byte[] utf8(String s) { return s.getBytes(StandardCharsets.UTF_8); }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void workerProcessHashes() throws IOException {
        try (Workers w = new Workers()) {
            assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", w.hash("abc"));
            assertEquals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", w.hash(""));
        }
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void streamCodec() throws IOException {
        Frame f = new Frame(Frame.GET, utf8("user:1"));
        var bytes = new ByteArrayOutputStream();
        FrameCodec.write(new DataOutputStream(bytes), f);
        byte[] raw = bytes.toByteArray();
        assertEquals(4 + 1 + 6, raw.length);
        assertEquals(7, ByteBuffer.wrap(raw).getInt(), "length = type + payload");
        var in = new DataInputStream(new ByteArrayInputStream(raw));
        assertEquals(f, FrameCodec.read(in));
        assertNull(FrameCodec.read(in), "a clean end of stream");
        byte[] huge = ByteBuffer.allocate(5).putInt(Frame.MAX_LENGTH + 1).put(Frame.GET).array();
        assertThrows(ProtocolException.class, () -> FrameCodec.read(new DataInputStream(new ByteArrayInputStream(huge))));
    }

    @Test
    @Tag("stage3")
    void bufferCodecHandlesPartialAndMultipleFrames() throws ProtocolException {
        Frame a = new Frame(Frame.PUT, utf8("abc")), b = new Frame(Frame.KEYS, utf8("u"));
        ByteBuffer ea = FrameCodec.encode(a), eb = FrameCodec.encode(b);
        ByteBuffer half = ByteBuffer.allocate(64);
        half.put(ea.duplicate().limit(5)).flip();
        assertTrue(FrameCodec.tryDecode(half).isEmpty());
        assertEquals(0, half.position(), "position unchanged");
        ByteBuffer two = ByteBuffer.allocate(64);
        two.put(ea).put(eb).flip();
        assertEquals(Optional.of(a), FrameCodec.tryDecode(two));
        assertEquals(Optional.of(b), FrameCodec.tryDecode(two));
        assertTrue(FrameCodec.tryDecode(two).isEmpty());
        ByteBuffer bad = ByteBuffer.allocate(8).putInt(0).flip();
        assertThrows(ProtocolException.class, () -> FrameCodec.tryDecode(bad));
    }

    @Test
    @Tag("stage3")
    void commandsAndResponsesRoundTrip() throws ProtocolException {
        Frame put = new Command.Put("k", utf8("v1")).toFrame();
        assertEquals(Frame.PUT, put.type());
        assertArrayEquals(new byte[]{0, 1, 'k', 'v', '1'}, put.payload());
        Command c = Command.from(put);
        assertInstanceOf(Command.Put.class, c);
        assertEquals("k", ((Command.Put) c).key());
        assertEquals(new Command.Get("x"), Command.from(new Command.Get("x").toFrame()));
        assertEquals(new Command.Keys("u:"), Command.from(new Command.Keys("u:").toFrame()));
        assertThrows(ProtocolException.class, () -> Command.from(new Frame((byte) 77, new byte[0])));
        assertEquals(new Response.NotFound(), Response.from(new Response.NotFound().toFrame()));
        assertEquals(new Response.Error("boom"), Response.from(new Response.Error("boom").toFrame()));
    }

    @Test
    @Tag("stage3")
    void store() {
        Store s = new Store();
        s.put("user:2", utf8("Bob"));
        s.put("user:1", utf8("Ann"));
        s.put("order:1", utf8("x"));
        assertEquals(List.of("user:1", "user:2"), s.keys("user:"));
        assertArrayEquals(utf8("Ann"), s.get("user:1").orElseThrow());
        assertTrue(s.delete("user:1"));
        assertFalse(s.delete("user:1"));
        assertInstanceOf(Response.NotFound.class, s.handle(new Command.Get("user:1")));
    }

    private static void clientScenario(int port) throws IOException {
        try (KvClient c = new KvClient("localhost", port); KvClient other = new KvClient("localhost", port)) {
            c.put("user:1", utf8("{\"type\":\"text\",\"value\":\"Ann\"}"));
            c.put("user:2", utf8("Bob"));
            c.put("cfg", new byte[0]);
            assertArrayEquals(utf8("Bob"), other.get("user:2").orElseThrow());
            assertArrayEquals(new byte[0], other.get("cfg").orElseThrow());
            assertTrue(c.get("nope").isEmpty());
            assertEquals(List.of("user:1", "user:2"), other.keys("user:"));
            assertTrue(c.delete("user:2"));
            assertFalse(c.delete("user:2"));
            assertEquals(List.of(), c.keys("zzz"));
        }
    }

    @Test
    @Tag("stage3")
    void blockingServer() throws IOException {
        try (BlockingServer server = new BlockingServer(0, new Store())) {
            clientScenario(server.start());
        }
    }

    @Test
    @Tag("stage3")
    void nioServerWithPartialWrites() throws Exception {
        try (NioServer server = new NioServer(0, new Store())) {
            int port = server.start();
            clientScenario(port);
            try (Socket s = new Socket("localhost", port)) {
                var out = s.getOutputStream();
                var in = new DataInputStream(s.getInputStream());
                ByteBuffer put = FrameCodec.encode(new Command.Put("slow", utf8("ok")).toFrame());
                while (put.hasRemaining()) { out.write(put.get()); out.flush(); Thread.sleep(10); }
                assertInstanceOf(Response.Ok.class, Response.from(FrameCodec.read(in)));
                ByteBuffer get1 = FrameCodec.encode(new Command.Get("slow").toFrame());
                ByteBuffer get2 = FrameCodec.encode(new Command.Get("none").toFrame());
                int n1 = get1.remaining();
                byte[] both = new byte[n1 + get2.remaining()];
                get1.get(both, 0, n1);
                get2.get(both, n1, get2.remaining());
                out.write(both);
                out.flush();
                Response r1 = Response.from(FrameCodec.read(in));
                assertArrayEquals(utf8("ok"), ((Response.Ok) r1).value());
                assertInstanceOf(Response.NotFound.class, Response.from(FrameCodec.read(in)));
            }
        }
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void ping() throws IOException {
        try (PingService p = new PingService(0)) {
            int port = p.start();
            assertTrue(PingService.ping("localhost", port, 3, Duration.ofMillis(300)));
        }
        int unused;
        try (DatagramSocket d = new DatagramSocket(0)) { unused = d.getLocalPort(); }
        assertFalse(PingService.ping("localhost", unused, 3, Duration.ofMillis(300)));
    }

    @Test
    @Tag("stage4")
    void mappedLogGrowsAndReplays(@TempDir Path dir) throws IOException {
        Path file = dir.resolve("kv.log");
        try (MappedLog log = new MappedLog(file, 64)) {
            for (int i = 0; i < 100; i++) log.appendPut("k" + i, utf8("value-" + i));
            log.appendDelete("k5");
            log.appendPut("k7", utf8("changed"));
        }
        assertTrue(Files.size(file) > 64, "the file must have grown");
        try (MappedLog log = new MappedLog(file, 64)) {
            Map<String, byte[]> state = log.replay();
            assertEquals(99, state.size());
            assertFalse(state.containsKey("k5"));
            assertArrayEquals(utf8("changed"), state.get("k7"));
            assertArrayEquals(utf8("value-99"), state.get("k99"));
        }
    }

    @Test
    @Tag("stage4")
    void sharedCounterIsSharedThroughTheFile(@TempDir Path dir) throws Exception {
        Path file = dir.resolve("stats.bin");
        try (SharedCounter a = new SharedCounter(file); SharedCounter b = new SharedCounter(file)) {
            Thread t1 = Thread.ofPlatform().start(() -> { for (int i = 0; i < 10_000; i++) a.increment(); });
            Thread t2 = Thread.ofPlatform().start(() -> { for (int i = 0; i < 10_000; i++) b.increment(); });
            t1.join();
            t2.join();
            assertEquals(20_000, a.get());
            assertEquals(20_000, b.get());
        }
        assertEquals(16, Files.size(file));
    }

    @Test
    @Tag("stage4")
    void polymorphicJson() throws IOException {
        var mapper = Snapshots.mapper();
        assertEquals(new Value.Text("Ann"), mapper.readValue("{\"type\":\"text\",\"value\":\"Ann\"}", Value.class));
        Value list = new Value.ListValue(List.of(new Value.Num(2.5), new Value.Text("x")));
        assertEquals(list, mapper.readValue(mapper.writeValueAsString(list), Value.class));
        assertTrue(mapper.writeValueAsString(new Value.Num(2.5)).replaceAll("\\s", "").contains("\"type\":\"num\""));
    }

    @Test
    @Tag("stage4")
    void snapshots(@TempDir Path dir) throws IOException {
        var snap = new Snapshots.Snapshot(Instant.parse("2025-07-01T10:00:00Z"),
                new TreeMap<>(Map.of("a", new Value.Text("Ann"), "b", new Value.ListValue(List.of(new Value.Num(1))))));
        Snapshots.save(dir.resolve("s1.json"), snap);
        assertTrue(Files.readString(dir.resolve("s1.json")).contains("\"2025-07-01T10:00:00Z\""), "ISO date, not a timestamp");
        assertEquals(snap.data(), Snapshots.load(dir.resolve("s1.json")).data());
        assertEquals(snap.takenAt(), Snapshots.load(dir.resolve("s1.json")).takenAt());
        Snapshots.saveStreaming(dir.resolve("s2.json"), snap);
        assertEquals(snap.data(), Snapshots.load(dir.resolve("s2.json")).data());
    }

    @Test
    @Tag("stage4")
    void strictConfig(@TempDir Path dir) throws IOException {
        assertEquals(new Config(7000, "./data"), Config.load(Files.writeString(dir.resolve("a.json"), "{\"port\":7000,\"dataDir\":\"./data\"}")));
        assertThrows(JsonMappingException.class, () -> Config.load(Files.writeString(dir.resolve("b.json"), "{\"port\":7000,\"colour\":\"red\"}")));
        assertThrows(JsonMappingException.class, () -> Config.load(Files.writeString(dir.resolve("c.json"), "{\"dataDir\":\"./data\"}")));
    }

    @Test
    @Tag("stage4")
    void gsonProducesTheSameShape() {
        Value v = new Value.ListValue(List.of(new Value.Text("Ann"), new Value.Num(3)));
        assertEquals(v, GsonValues.fromJson(GsonValues.toJson(v)));
        assertEquals(new Value.Text("Ann"), GsonValues.fromJson("{\"type\":\"text\",\"value\":\"Ann\"}"));
    }

    @Test
    @Tag("stage4")
    void binaryExport(@TempDir Path dir) throws IOException {
        Store s = new Store();
        s.put("a", utf8("1"));
        s.put("b", utf8("2"));
        s.exportBinary(dir.resolve("store.bin"));
        Store copy = new Store();
        copy.importBinary(dir.resolve("store.bin"));
        assertEquals(List.of("a", "b"), copy.keys(""));
        assertArrayEquals(utf8("2"), copy.get("b").orElseThrow());
    }
}
