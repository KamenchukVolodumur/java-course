package pl.mini.bkp;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import pl.mini.bkp.archive.ZipBackup;
import pl.mini.bkp.archive.ZipRestore;
import pl.mini.bkp.fs.Cleanup;
import pl.mini.bkp.fs.DiskSpace;
import pl.mini.bkp.fs.FileEntry;
import pl.mini.bkp.fs.Snapshot;
import pl.mini.bkp.index.IndexFile;
import pl.mini.bkp.index.IndexReader;
import pl.mini.bkp.index.IndexWriter;
import pl.mini.bkp.io.*;

import java.io.*;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

import static org.junit.jupiter.api.Assertions.*;

class BkpTest {

    @TempDir
    Path tmp;

    private Path write(String rel, String text) throws IOException {
        Path p = tmp.resolve("src").resolve(rel);
        Files.createDirectories(p.getParent());
        return Files.writeString(p, text);
    }

    private static long crcOf(byte[] data) {
        CRC32 c = new CRC32();
        c.update(data);
        return c.getValue();
    }

    private static Set<String> zipEntries(Path zip) throws IOException {
        try (ZipFile z = new ZipFile(zip.toFile())) {
            Set<String> names = new TreeSet<>();
            z.stream().forEach(e -> names.add(e.getName()));
            return names;
        }
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void copyCountsBytesAndKeepsStreamsOpen() throws IOException {
        byte[] data = new byte[10_000];
        new Random(1).nextBytes(data);
        var out = new ByteArrayOutputStream() {
            boolean closed;
            @Override public void close() { closed = true; }
        };
        assertEquals(10_000, Streams.copy(new ByteArrayInputStream(data), out, 512));
        assertArrayEquals(data, out.toByteArray());
        assertFalse(out.closed);
    }

    @Test
    @Tag("stage1")
    void countingInputStream() throws IOException {
        try (var in = new CountingInputStream(new ByteArrayInputStream(new byte[100]))) {
            in.read();
            in.read(new byte[10], 0, 10);
            in.skip(20);
            in.readAllBytes();
            assertEquals(100, in.getCount());
        }
    }

    @Test
    @Tag("stage1")
    void checksumsAndGzip() throws IOException {
        byte[] data = "hello backup ".repeat(1000).getBytes(StandardCharsets.UTF_8);
        Path file = Files.write(tmp.resolve("a.bin"), data);
        assertEquals(crcOf(data), Checksums.crc32(file));
        Gzip.compress(file, tmp.resolve("a.gz"));
        assertTrue(Files.size(tmp.resolve("a.gz")) < data.length);
        Gzip.decompress(tmp.resolve("a.gz"), tmp.resolve("b.bin"));
        assertArrayEquals(data, Files.readAllBytes(tmp.resolve("b.bin")));
    }

    @Test
    @Tag("stage1")
    void randomAccess() throws IOException {
        Path file = Files.write(tmp.resolve("r.bin"), "0123456789".getBytes(StandardCharsets.US_ASCII));
        assertArrayEquals("3456".getBytes(StandardCharsets.US_ASCII), Streams.readRange(file, 3, 4));
        assertThrows(EOFException.class, () -> Streams.readRange(file, 8, 5));
    }

    @Test
    @Tag("stage1")
    void encodings() throws IOException {
        Charset cp1251 = Charset.forName("windows-1251");
        Path src = Files.writeString(tmp.resolve("w.txt"), "Привіт", cp1251);
        Charsets.convert(src, cp1251, tmp.resolve("u.txt"), StandardCharsets.UTF_8);
        assertEquals("Привіт", Files.readString(tmp.resolve("u.txt"), StandardCharsets.UTF_8));
        Files.write(tmp.resolve("bom8"), new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF, 'a'});
        Files.write(tmp.resolve("bom16le"), new byte[]{(byte) 0xFF, (byte) 0xFE, 'a', 0});
        Files.write(tmp.resolve("bom16be"), new byte[]{(byte) 0xFE, (byte) 0xFF, 0, 'a'});
        assertEquals(Optional.of(StandardCharsets.UTF_8), Charsets.detectBom(tmp.resolve("bom8")));
        assertEquals(Optional.of(StandardCharsets.UTF_16LE), Charsets.detectBom(tmp.resolve("bom16le")));
        assertEquals(Optional.of(StandardCharsets.UTF_16BE), Charsets.detectBom(tmp.resolve("bom16be")));
        assertEquals(Optional.empty(), Charsets.detectBom(src));
        assertEquals(Optional.empty(), Charsets.detectBom(Files.write(tmp.resolve("empty"), new byte[0])));
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void snapshotUsesPortablePathsAndSkipsExcludedDirs() throws IOException {
        write("a.txt", "A");
        write("sub/deep/b.txt", "BB");
        write(".git/config", "x");
        write("target/c.class", "x");
        Snapshot s = Snapshot.scan(tmp.resolve("src"), Set.of(".git", "target"));
        assertEquals(List.of("a.txt", "sub/deep/b.txt"), s.entries().stream().map(FileEntry::path).toList());
        FileEntry b = s.entries().get(1);
        assertEquals(2, b.size());
        assertEquals(crcOf("BB".getBytes(StandardCharsets.UTF_8)), b.crc());
        assertEquals(Files.getLastModifiedTime(tmp.resolve("src/sub/deep/b.txt")).toMillis(), b.modified());
        assertTrue(s.warnings().isEmpty());
    }

    @Test
    @Tag("stage2")
    void cleanupFindsOldFiles() throws IOException {
        Path old = write("x/old.tmp", "o");
        write("x/new.tmp", "n");
        write("x/old.txt", "t");
        Files.setLastModifiedTime(old, FileTime.from(Instant.now().minus(Duration.ofDays(10))));
        Files.setLastModifiedTime(tmp.resolve("src/x/old.txt"), FileTime.from(Instant.now().minus(Duration.ofDays(10))));
        assertEquals(List.of(old), Cleanup.findOld(tmp.resolve("src"), "**/*.tmp", Duration.ofDays(7)));
        Path dir = Files.createDirectories(tmp.resolve("b"));
        for (String n : List.of("backup-0002.zip", "backup-0001.idx", "backup-0001.zip", "notes.txt"))
            Files.writeString(dir.resolve(n), "");
        assertEquals(List.of("backup-0001.idx", "backup-0001.zip", "backup-0002.zip"),
                Cleanup.listTop(dir).stream().map(p -> p.getFileName().toString()).toList());
    }

    @Test
    @Tag("stage2")
    void diskSpace() throws IOException {
        DiskSpace.check(tmp, 1);
        IOException e = assertThrows(IOException.class, () -> DiskSpace.check(tmp, Long.MAX_VALUE));
        assertTrue(e.getMessage().startsWith("not enough space on "), e.getMessage());
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void indexFormatAndRoundTrip() throws IOException {
        Path idx = tmp.resolve("backup-0001.idx");
        List<FileEntry> entries = List.of(new FileEntry("a.txt", 1, 1000, 42), new FileEntry("sub/Їжак.txt", 2, 2000, 43));
        try (IndexWriter w = new IndexWriter(idx, 123456789L)) {
            for (FileEntry e : entries) w.add(e);
        }
        try (var in = new DataInputStream(Files.newInputStream(idx))) {
            assertEquals(IndexFile.MAGIC, in.readInt());
            assertEquals(1, in.readShort());
            assertEquals(2, in.readInt(), "count updated in place");
            assertEquals(123456789L, in.readLong());
            assertEquals("a.txt", in.readUTF());
        }
        assertEquals(entries, IndexReader.read(idx));
        assertEquals(entries.get(1), IndexFile.load(idx).get("sub/Їжак.txt"));
    }

    @Test
    @Tag("stage3")
    void indexErrors() throws IOException {
        Path bad = Files.write(tmp.resolve("bad.idx"), new byte[]{1, 2, 3, 4, 0, 1, 0, 0, 0, 0});
        IOException e = assertThrows(IOException.class, () -> IndexReader.read(bad));
        assertEquals("not a bkp index", e.getMessage());
        Path idx = tmp.resolve("t.idx");
        try (IndexWriter w = new IndexWriter(idx, 0)) {
            w.add(new FileEntry("a", 1, 1, 1));
            w.add(new FileEntry("b", 1, 1, 1));
        }
        byte[] all = Files.readAllBytes(idx);
        Files.write(idx, Arrays.copyOf(all, all.length - 5));
        EOFException eof = assertThrows(EOFException.class, () -> IndexReader.read(idx));
        assertNotNull(eof.getMessage());
        assertTrue(eof.getMessage().contains("1"), eof.getMessage());
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void incrementalBackupAndRestore() throws IOException {
        Path src = tmp.resolve("src");
        Path a = write("a.txt", "version 1");
        write("sub/b.txt", "bee");
        write(".git/HEAD", "ref");
        Path backups = tmp.resolve("backups");

        Path first = ZipBackup.backup(src, backups);
        assertEquals("backup-0001.zip", first.getFileName().toString());
        assertTrue(Files.exists(backups.resolve("backup-0001.idx")));
        Set<String> e1 = zipEntries(first);
        assertTrue(e1.containsAll(Set.of("a.txt", "sub/b.txt", "manifest.properties")), e1.toString());
        assertFalse(e1.contains(".git/HEAD"));

        Files.writeString(a, "version 2, longer");
        Files.delete(src.resolve("sub/b.txt"));
        write("c.txt", "new");
        Path second = ZipBackup.backup(src, backups);
        assertEquals("backup-0002.zip", second.getFileName().toString());
        Set<String> e2 = zipEntries(second);
        assertTrue(e2.containsAll(Set.of("a.txt", "c.txt", "deleted.txt", "manifest.properties")), e2.toString());
        assertFalse(e2.contains("sub/b.txt"));
        try (ZipFile z = new ZipFile(second.toFile())) {
            String deleted = new String(z.getInputStream(z.getEntry("deleted.txt")).readAllBytes(), StandardCharsets.UTF_8);
            assertEquals(List.of("sub/b.txt"), deleted.lines().filter(l -> !l.isBlank()).toList());
        }

        Path r1 = tmp.resolve("r1");
        ZipRestore.restore(backups, 1, r1);
        assertEquals("version 1", Files.readString(r1.resolve("a.txt")));
        assertEquals("bee", Files.readString(r1.resolve("sub/b.txt")));
        assertFalse(Files.exists(r1.resolve("manifest.properties")));

        Path r2 = tmp.resolve("r2");
        ZipRestore.restore(backups, 2, r2);
        assertEquals("version 2, longer", Files.readString(r2.resolve("a.txt")));
        assertEquals("new", Files.readString(r2.resolve("c.txt")));
        assertFalse(Files.exists(r2.resolve("sub/b.txt")));
    }

    @Test
    @Tag("stage4")
    void unchangedTreeGivesAnEmptyIncrement() throws IOException {
        write("a.txt", "same");
        Path backups = tmp.resolve("backups");
        ZipBackup.backup(tmp.resolve("src"), backups);
        Path second = ZipBackup.backup(tmp.resolve("src"), backups);
        Set<String> names = zipEntries(second);
        names.removeAll(Set.of("manifest.properties", "deleted.txt"));
        assertEquals(Set.of(), names);
    }

    @Test
    @Tag("stage4")
    void zipSlipIsRejected() throws IOException {
        Path backups = Files.createDirectories(tmp.resolve("evil-backups"));
        try (var zip = new ZipOutputStream(Files.newOutputStream(backups.resolve("backup-0001.zip")))) {
            zip.putNextEntry(new ZipEntry("../../evil.txt"));
            zip.write("gotcha".getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
        }
        Path target = tmp.resolve("deep/target");
        assertThrows(IOException.class, () -> ZipRestore.restore(backups, 1, target));
        assertFalse(Files.exists(tmp.resolve("evil.txt")));
    }
}
