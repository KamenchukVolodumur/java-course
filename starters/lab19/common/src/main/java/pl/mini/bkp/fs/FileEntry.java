package pl.mini.bkp.fs;

/** {@code path} is relative to the backup source, with "/" as the separator on every OS. */
public record FileEntry(String path, long size, long modified, long crc) { }
