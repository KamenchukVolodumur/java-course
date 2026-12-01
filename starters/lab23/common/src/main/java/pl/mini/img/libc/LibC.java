package pl.mini.img.libc;

/** static final MethodHandles for C standard library functions (Linker.nativeLinker().defaultLookup()). */
public final class LibC {
    private LibC() { }

    /** strlen of the UTF-8 bytes: "Привіт" -&gt; 12. */
    public static long strlen(String s) { throw new UnsupportedOperationException("TODO"); }

    /** toupper in a loop over a native copy of s, read back with getString(0). */
    public static String toUpper(String s) { throw new UnsupportedOperationException("TODO"); }

    /** qsort with a Java comparator as an upcall; returns a new array sorted in descending order. */
    public static int[] sortDescending(int[] data) { throw new UnsupportedOperationException("TODO"); }

    /** getpid() or _getpid() on Windows. */
    public static long pid() { throw new UnsupportedOperationException("TODO"); }

    /** fopen(path, "r") of a missing file with captureCallState("errno"); returns errno (or 0 if the file opened). */
    public static int openErrno(String path) { throw new UnsupportedOperationException("TODO"); }

    /** strerror(errno). */
    public static String errorText(int errno) { throw new UnsupportedOperationException("TODO"); }

    /** abs through a critical(false) downcall. */
    public static int abs(int v) { throw new UnsupportedOperationException("TODO"); }
}
