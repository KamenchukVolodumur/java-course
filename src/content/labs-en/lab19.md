---
title: Lab 19: The File System — an Incremental Backup Utility
description: Byte streams, manual buffered copying and transferTo, decorators (buffering, CheckedInputStream, GZIP, a custom FilterInputStream), text encodings; Path, Files, attributes, recursive walking and searching, temporary directories, disk volumes and WatchService; a binary index on DataOutputStream and RandomAccessFile; ZIP archives, Zip Slip protection, ZipFile, ZIP as a file system, JAR and GZIP.
---

## Before You Start

You will write a console utility `bkp` that makes incremental backups of a directory: the first backup contains all files, the following ones only the changed files. The state of the previous backup is stored in a binary index file.

```text
bkp backup  <source> <backup-dir>          # a new backup: backup-0001.zip, backup-0002.zip, ...
bkp list    <backup-dir>                   # list of backups and the number of files in each
bkp restore <backup-dir> <number> <target>
bkp watch   <source> <backup-dir>          # an automatic backup after changes
```

```text
src/main/java/pl/mini/bkp/
├── Bkp.java                  ← main, command parsing
├── io/      Streams, CountingInputStream, Checksums, Gzip, Charsets
├── fs/      Snapshot, FileEntry, Cleanup, DiskSpace
├── index/   IndexWriter, IndexReader, IndexFile
└── archive/ ZipBackup, ZipRestore, Manifest, Watcher
```

### Rules

* The standard library only. Paths are `Path`, not `String` (except when parsing arguments).
* Every opened stream, channel, `ZipFile`, `FileSystem`, `DirectoryStream` and `Stream<Path>` is closed with try-with-resources.
* The program behaves the same on Windows and Linux: no manual `"\\"` or `"/"` when building file-system paths.

## A Quick Theory Recap

```java
try (InputStream in = new BufferedInputStream(Files.newInputStream(src));
     OutputStream out = new GZIPOutputStream(new BufferedOutputStream(Files.newOutputStream(dst)))) {
    in.transferTo(out);
}
```

```java
Path rel = root.relativize(file);                       // a/b/c.txt
Path target = dest.resolve(rel).normalize();
if (!target.startsWith(dest)) throw new IOException("Zip Slip: " + rel);
```

```java
try (FileSystem zip = FileSystems.newFileSystem(zipPath, Map.of("create", "true"))) {
    Files.writeString(zip.getPath("/manifest.properties"), text);
}
```

## Stage 1: Byte and Text Streams

### 1.1. Streams and Decorators

| Method / class | What it does | Requirements |
| --- | --- | --- |
| `long Streams.copy(InputStream in, OutputStream out, int bufferSize)` | copies everything from `in` to `out` in chunks of `bufferSize` bytes and returns the number of bytes copied | a manual `read(byte[])`/`write(byte[], 0, n)` loop; does **not** close the streams |
| `class CountingInputStream extends FilterInputStream` | a stream wrapper: reads exactly like the wrapped stream and counts the bytes read (and skipped) — `getCount()` | override `read()`, `read(byte[], int, int)` and `skip` |
| `long Checksums.crc32(Path file)` | returns the CRC32 checksum of the file's contents | `CheckedInputStream` with `CRC32`, an 8 KB buffer |
| `Gzip.compress(Path src, Path dst)` / `Gzip.decompress(Path src, Path dst)` | compresses the file `src` into the GZIP file `dst` / decompresses it back; `decompress(compress(f))` gives bytes identical to `f` | `GZIPOutputStream` / `GZIPInputStream` |

**Reading:** [I/O Streams → Stream Decorators](#07-io-streams/sec-3) · [I/O Streams → Buffering](#07-io-streams/sec-3-h0) · [I/O Streams → Copying a Stream](#07-io-streams/sec-1-h2)

### 1.2. The bkp bench Command

`bkp bench <dir>` writes 20 MB one byte at a time (`write(int)`) in two ways and prints the times:

```text
unbuffered: 41230 ms
buffered:   95 ms
```

* unbuffered — `Files.newOutputStream`;
* buffered — `new BufferedOutputStream(Files.newOutputStream(...))`.

**Reading:** [I/O Streams → Buffering](#07-io-streams/sec-3-h0)

### 1.3. Random Access

`byte[] Streams.readRange(Path file, long offset, int length)` returns `length` bytes of the file starting at position `offset`, without reading the file from the start. With `RandomAccessFile` (`seek` + `readFully`).

**Reading:** [I/O Streams → Random Access](#07-io-streams/sec-1-h3)

### 1.4. Text and Encodings

| Method | What it does | Requirements |
| --- | --- | --- |
| `Charsets.convert(Path src, Charset from, Path dst, Charset to)` | re-encodes a text file: reads `src` in the `from` encoding and writes the same text to `dst` in the `to` encoding | `Files.newBufferedReader`/`newBufferedWriter` |
| `Optional<Charset> detectBom(Path file)` | detects the encoding from the BOM at the start of the file: UTF-8 (`EF BB BF`), UTF-16LE (`FF FE`), UTF-16BE (`FE FF`); no BOM → `Optional.empty()` | |

**Reading:** [I/O Streams → Adapters: Text](#07-io-streams/sec-4) · [I/O Streams → Encodings](#07-io-streams/sec-4-h0)

### Tests

Add your own `StreamsTest`:

| Test | What to check |
| --- | --- |
| `wrongCharset()` | `"Привіт"` saved in `windows-1251`: `Files.readString(file, UTF_8)` → `MalformedInputException`, while `new String(bytes, UTF_8)` contains `'�'` |
| `convertRoundTrip()` | `windows-1251` → `UTF-8` → reading gives `"Привіт"` |
| `bom()` | files with the three kinds of BOM and without one |

## Stage 2: The File System

### 2.1. Snapshot

`record FileEntry(String path, long size, long modified, long crc)`: `path` is a relative path with `/` as the separator on every OS (`root.relativize(p)` + joining `getName(i)`).

`Snapshot.scan(Path root, Set<String> excludedDirs)` describes the current state of the `root` directory: `entries()` — one `FileEntry` for every file in all subdirectories, `warnings()` — the files that could not be read. With `Files.walkFileTree` + `SimpleFileVisitor`:

* directories from `excludedDirs` (`.git`, `target`) are skipped with `SKIP_SUBTREE`;
* symbolic links are not followed;
* access errors (`visitFileFailed`) go into a warnings list, and the walk continues;
* the size and modification time come from `BasicFileAttributes`, not from separate `Files.size`/`getLastModifiedTime` calls.

**Reading:** [File System → Recursive Traversal and Search](#07-filesystem/sec-3-h1) · [File System → File Information and Attributes](#07-filesystem/sec-2-h0)

### 2.2. Searching and Cleaning Up

| Method | What it does | Via |
| --- | --- | --- |
| `List<Path> Cleanup.findOld(Path root, String glob, Duration olderThan)` | finds the files in `root` and its subdirectories that match the `glob` pattern (`"**/*.tmp"`) and were last modified more than `olderThan` ago | `Files.find` + `BiPredicate<Path, BasicFileAttributes>` + `PathMatcher` (`"glob:" + glob`) |
| `List<Path> Cleanup.listTop(Path dir)` | returns the `*.zip` and `*.idx` files directly in `dir` (no subdirectories), sorted by name | a `DirectoryStream` with the `"*.{zip,idx}"` filter |

**Reading:** [File System → Recursive Traversal and Search](#07-filesystem/sec-3-h1) · [File System → File Operations: Files](#07-filesystem/sec-2)

### 2.3. Attributes and Paths

* `bkp list` prints for every backup its size, creation time, owner (`Files.getOwner`) and, if the file system supports it (`supportedFileAttributeViews()`), POSIX permissions or DOS attributes.
* `bkp backup` accepts relative paths and `~`: `~` → `System.getProperty("user.home")`, the rest — `toAbsolutePath()`/`toRealPath()`.
* Rewrite the method with an "old" `java.io.File` parameter to use `Path` (`toPath()`).

**Reading:** [File System → File Information and Attributes](#07-filesystem/sec-2-h0) · [File System → Combining Paths](#07-filesystem/sec-1-h0)

### 2.4. DiskSpace

* `DiskSpace.check(Path target, long needed)` checks that the volume holding `target` has at least `needed` bytes free (`FileStore.getUsableSpace()`); if so, it does nothing, otherwise → `IOException("not enough space on <store>: need X MB, have Y MB")`.
* `bkp list` also prints all volumes of `FileSystems.getDefault().getFileStores()` with their type and free space.

**Reading:** [File System → Disk Volumes](#07-filesystem/sec-4)

### Tests: Paths

A `PathsTest` — `assertEquals` for each expression:

```java
Path.of("a/./b/../c").normalize()
Path.of("a/b").resolve("c")             Path.of("a/b").resolveSibling("c")
Path.of("a/../b").startsWith("b")       Path.of("a/../b").normalize().startsWith("b")
Path.of("/x/y").relativize(Path.of("/x/z/w"))
```

For `toRealPath()`, create a file in a `@TempDir` and check that `toRealPath()` of a non-existent path → `NoSuchFileException`.

**Reading:** [File System → Paths: Path](#07-filesystem/sec-1) · [File System → Combining Paths](#07-filesystem/sec-1-h0)

## Stage 3: The Binary Index

After every backup a `backup-NNNN.idx` is stored next to it:

```text
int     magic   = 0x424B5031 ("BKP1")
short   version = 1
int     count                     ← the number of entries
long    createdAt (epoch millis)
entry × count:
    UTF     path                  (DataOutputStream.writeUTF)
    long    size
    long    modified
    long    crc
```

### 3.1. IndexWriter

`new IndexWriter(Path file, long createdAt)` creates the index file, `add(FileEntry)` appends an entry, `close()` finishes the file (`IndexWriter implements AutoCloseable`). The number of entries is not known in advance, so:

1. `DataOutputStream(BufferedOutputStream(...))`.
2. First writes `count = 0` and appends the entries one by one.
3. At the end it **updates the header in place** with a `RandomAccessFile`: `seek(6)` + `writeInt(count)`.

**Reading:** [I/O Streams → Adapters: Binary Data](#07-io-streams/sec-5)

### 3.2. IndexReader

`List<FileEntry> IndexReader.read(Path file)` reads the index and returns the entries in the order they were written.

| Situation | Result |
| --- | --- |
| a wrong `magic` | `IOException("not a bkp index")` |
| a truncated file | an `EOFException` whose message says how many entries were read |

`Map<String, FileEntry> IndexFile.load(Path)` returns the same entries as a "path → entry" map; it is needed in stage 4 to find changes.

**Reading:** [I/O Streams → Adapters: Binary Data](#07-io-streams/sec-5) · [I/O Streams → Random Access](#07-io-streams/sec-1-h3)

### Tests

| Test | What to check |
| --- | --- |
| `roundTrip()` | writing and reading 1000 entries |
| `truncated()` | a file cut in the middle of an entry → `EOFException` |
| `longPath()` | a path longer than 65,535 UTF-8 bytes → `UTFDataFormatException` when writing |

## Stage 4: Archives and Watching

### 4.1. ZipBackup

`Path ZipBackup.backup(Path source, Path backupDir)` makes the next incremental backup of the `source` directory into `backupDir` (the `.git` and `target` directories are not copied) and returns the path of the created archive:

1. Compare the current `Snapshot` with the previous backup's index.
2. Write new or changed files (a different `size`, `modified` or `crc`) into `backup-NNNN.zip` with a `ZipOutputStream` and `ZipEntry.setLastModifiedTime`.
3. List the deleted files in `deleted.txt` inside the archive.
4. Open the same archive as a **file system** (`FileSystems.newFileSystem`) and add `manifest.properties`: the backup number, the source, the file count, the time.

The first backup is full. Check: after changing 1 and then 5 files, `bkp list` shows that the 2nd and 3rd backups contain exactly 1 and 5 files.

**Reading:** [Archives → Creating an Archive from a Directory](#07-archives/sec-1-h0)

### 4.2. ZipRestore

* `ZipRestore.restore(Path backupDir, int number, Path target)` restores into `target` the state of the source as of backup `number`: unpacks backups 1..`number` in order, deleting the files from `deleted.txt`. `manifest.properties` and `deleted.txt` themselves are not restored.
* **Zip Slip protection:** before writing, check `target.resolve(name).normalize().startsWith(target)`.
* Test: a "malicious" archive with an entry `../../evil.txt` → the restore throws and no file is created outside `target`.
* `bkp list` reads the entry count and `manifest.properties` through `ZipFile` — without unpacking the whole archive.

**Reading:** [Archives → Extracting and Protecting against Zip Slip](#07-archives/sec-1-h1) · [Archives → Random Access: ZipFile](#07-archives/sec-1-h2)

### 4.3. Watcher

`bkp watch`:

* registers a `WatchService` on the source and all its subdirectories; new directories — on the fly;
* prints the `ENTRY_CREATE/MODIFY/DELETE` events;
* runs `backup` at most once per 5 seconds after the last event (debounce);
* handles `OVERFLOW`.

**Reading:** [File System Events](#07-filesystem/sec-5)

### 4.4. JAR and GZIP

* Package the tool into `bkp.jar`: `jar --create --file bkp.jar --main-class pl.mini.bkp.Bkp -C target/classes .`, run `java -jar bkp.jar list ...`.
* `bkp version` reads `Main-Class` from its own `MANIFEST.MF` via `JarFile.getManifest()`.
* The `--gzip-index` option stores the index as `.idx.gz` — only by adding the `GZIPOutputStream`/`GZIPInputStream` decorator, with no format changes.

Commit, tag it `lab19` and push.

**Reading:** [Archives → JAR](#07-archives/sec-1-h4) · [Archives → GZIP and TAR](#07-archives/sec-2)
