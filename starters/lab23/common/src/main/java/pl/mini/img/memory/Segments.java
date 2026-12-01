package pl.mini.img.memory;

/** Stage 1: experiments with segments and arenas; ImgDemo prints their results. */
public final class Segments {
    private Segments() { }

    /** Allocates count ints in Arena.ofConfined(), fills them with i * 3 and sums them with getAtIndex. */
    public static long fillAndSum(int count) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Keeps a segment after its arena is closed and reads it: must throw IllegalStateException. */
    public static int readAfterClose() {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Writes 42 into a segment of Arena.ofShared() (shared = true) or Arena.ofConfined() and reads it from another thread.
     * The exception of the other thread is rethrown (a confined segment -&gt; WrongThreadException).
     */
    public static int readFromOtherThread(boolean shared) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }

    /** asSlice(offset, 4): writes value through the slice and returns what the original segment holds at offset. */
    public static int writeThroughSlice(long offset, int value) {
        throw new UnsupportedOperationException("TODO");
    }

    /** MemorySegment.ofArray -&gt; copy into a native segment -&gt; toArray(JAVA_INT). */
    public static int[] roundTrip(int[] data) {
        throw new UnsupportedOperationException("TODO");
    }
}
