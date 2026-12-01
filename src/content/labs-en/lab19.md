---
title: Lab 19: The File System — an Incremental Backup Utility
description: Byte streams, manual buffered copying and transferTo, decorators (buffering, CheckedInputStream, GZIP, a custom FilterInputStream), text encodings; Path, Files, attributes, recursive walking and searching, temporary directories, disk volumes and WatchService; a binary index on DataOutputStream and RandomAccessFile; ZIP archives, Zip Slip protection, ZipFile, ZIP as a file system, JAR and GZIP.
---

## Before You Start

> [!NOTE]
> **Lectures:** 07.1 "I/O Streams", 07.2 "The File System", 07.3 "Archives" · **Time:** 3 h · **Points:** 10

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

## Stage 1: Byte and Text Streams (3 pts)

### Streams and Decorators

* `long copy(InputStream in, OutputStream out, int bufferSize)` — a manual `read(byte[])`/`write(byte[], 0, n)` loop that returns the number of bytes. It does not close the streams (that is the job of whoever opened them).
* `class CountingInputStream extends FilterInputStream` — counts the bytes read (`getCount()`); override **both** `read()` and `read(byte[], int, int)`, and also `skip`.
* `long Checksums.crc32(Path file)` — via `CheckedInputStream` with `CRC32`, an 8 KB buffer.
* `Gzip.compress(Path src, Path dst)` and `Gzip.decompress(Path src, Path dst)`.

❓ Measure the time to write 20 MB one byte at a time (`write(int)`) to `Files.newOutputStream` **without** a buffer and **with** a `BufferedOutputStream`. Explain the difference. What does `flush()` do and why is it not needed after `close()`? What happens to the data in the buffer if you forget `close()`?

### Random Access

* `byte[] readRange(Path file, long offset, int length)` — via `RandomAccessFile` (`seek` + `readFully`). ❓ Why is a manual `skip` on an `InputStream` worse than `seek` for a 4 GB file?

### Text and Encodings

* `Charsets.convert(Path src, Charset from, Path dst, Charset to)` — via `InputStreamReader`/`OutputStreamWriter` (or `Files.newBufferedReader`/`newBufferedWriter`).
* `Optional<Charset> detectBom(Path file)` — recognizes the BOM of UTF-8 (`EF BB BF`), UTF-16 LE/BE.
* ❓ Save the string `"Привіт"` in `windows-1251` and read it as UTF-8. What do you get and why does `Files.readString` throw `MalformedInputException` while `new String(bytes, UTF_8)` does not?

## Stage 2: The File System (3 pts)

### Snapshot

* `record FileEntry(String path, long size, long modified, long crc)`; `path` is a relative path with `/` as the separator (the same on every OS): `root.relativize(p)` + joining `getName(i)`.
* `Snapshot.scan(Path root, Set<String> excludedDirs)` — via `Files.walkFileTree` with a `SimpleFileVisitor`: it skips directories from `excludedDirs` (`.git`, `target`) with `SKIP_SUBTREE`, does not follow symbolic links, records access errors (`visitFileFailed`) in a list of warnings and continues.
* Take the size and modification time from `BasicFileAttributes`, not from separate `Files.size`/`getLastModifiedTime` calls. ❓ Why?

### Searching and Cleanup

* `Cleanup.findOld(Path root, String glob, Duration olderThan)` — via `Files.find` with a `BiPredicate<Path, BasicFileAttributes>` and a `PathMatcher` (`FileSystems.getDefault().getPathMatcher("glob:**/*.tmp")`).
* `Cleanup.listTop(Path dir)` — a `DirectoryStream` with the filter `"*.{zip,idx}"`.

### Attributes, Paths, Special Directories

* In `bkp list`, print for every backup its size, creation time, owner (`Files.getOwner`) and, if the file system supports them (`supportedFileAttributeViews()`), POSIX permissions or DOS attributes.
* `bkp backup` accepts relative paths and `~`: expand `~` with `System.getProperty("user.home")`, the rest with `Path.of("").toAbsolutePath()`/`toRealPath()`.
* ❓ Explain with examples the difference between `normalize()`, `toAbsolutePath()` and `toRealPath()`; between `resolve` and `resolveSibling`; what `Path.of("a/../b").startsWith("b")` returns.
* Legacy: `Bkp` has a method that accepts a `java.io.File` from the "old API". Convert it to a `Path` (`toPath()`) and explain two drawbacks of `File` (for example, `delete()` returns a `boolean` without a reason).

### DiskSpace

* Before copying, `DiskSpace.check(Path target, long needed)` checks `FileStore.getUsableSpace()` and throws `IOException("not enough space on <store>: need X MB, have Y MB")`.
* `bkp list` also prints all volumes of `FileSystems.getDefault().getFileStores()` with their type and free space.

## Stage 3: The Binary Index (2 pts)

After every backup, a `backup-NNNN.idx` is stored next to it:

```text
int     magic   = 0x424B5031 ("BKP1")
short   version = 1
int     count                     ← number of entries
long    createdAt (epoch millis)
entry × count:
    UTF     path                  (DataOutputStream.writeUTF)
    long    size
    long    modified
    long    crc
```

* `IndexWriter` — `DataOutputStream(BufferedOutputStream(...))`. It first writes `count = 0`, then appends the entries and **updates the header in place** with `RandomAccessFile` (`seek(6)` + `writeInt`). ❓ Why can't `count` simply be known in advance when streaming the scan of a very large tree?
* `IndexReader` — `DataInputStream`; a wrong `magic` → `IOException("not a bkp index")`; a truncated file → `EOFException` with a message saying how many entries were read.
* `Map<String, FileEntry> IndexFile.load(Path)` is used in stage 4 to find changes.
* ❓ Why is `writeUTF` unsuitable for strings longer than 65,535 bytes and how do you work around it?

## Stage 4: Archives and Watching (2 pts)

### ZipBackup

* Compares the current `Snapshot` with the index of the previous backup: new or changed files (a different `size`, `modified` or `crc`) go into `backup-NNNN.zip` through `ZipOutputStream`, with `ZipEntry.setLastModifiedTime`. Deleted files are listed in `deleted.txt` inside the archive.
* After writing with `ZipOutputStream`, open the same archive as a **file system** (`FileSystems.newFileSystem`) and add `manifest.properties` (backup number, source, file count, time) with `Files.writeString`.
* The first backup is full; ❓ fill in a table of the sizes of three consecutive backups after changing 1 and 5 files.

### ZipRestore

* Restores the state as of backup N: unpacks backups 1..N in order, deleting the files listed in `deleted.txt`.
* **Zip Slip protection:** before writing each entry, check that `target.resolve(name).normalize().startsWith(target)`. Create a "malicious" archive with the entry `../../evil.txt` and show that the restore rejects it.
* `bkp list` reads the number of entries and `manifest.properties` through `ZipFile` (random access, without unpacking the whole archive).

### Watcher

* `bkp watch` registers a `WatchService` on the source and all subdirectories (registering new directories on the fly), prints `ENTRY_CREATE/MODIFY/DELETE` events and runs `backup` no more often than once per 5 seconds after the last event (debounce). Handle `OVERFLOW`.

### JAR and GZIP

* Package the utility into `bkp.jar` (`jar --create --file bkp.jar --main-class pl.mini.bkp.Bkp -C target/classes .`) and run `java -jar bkp.jar list ...`. Read `MANIFEST.MF` programmatically with `JarFile.getManifest()`.
* The `--gzip-index` option stores the index compressed (`.idx.gz`) — only by adding a `GZIPOutputStream`/`GZIPInputStream` decorator, without changing the format. ❓ Why does GZIP compress only a single stream, so that it is combined with TAR for several files?

Commit, tag it `lab19` and push.
