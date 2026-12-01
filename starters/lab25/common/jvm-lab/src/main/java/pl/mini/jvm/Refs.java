package pl.mini.jvm;

/** Stage 4: WeakHashMap metadata and PhantomReference + ReferenceQueue notifications. */
public final class Refs {
    private Refs() { }

    /** Attaches metadata to an object in a WeakHashMap&lt;Object, String&gt; (the value must not reference the key). */
    public static void attach(Object key, String metadata) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The number of entries still in the map. */
    public static int metadataCount() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Calls release (on a background thread polling a ReferenceQueue) once owner has been collected. */
    public static void onCollected(Object owner, Runnable release) {
        throw new UnsupportedOperationException("TODO");
    }
}
