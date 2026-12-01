package pl.mini.jvm;

import java.util.Optional;

/** "Images" of imageSize bytes kept behind SoftReferences: the GC clears them instead of throwing OutOfMemoryError. */
public class ImageCache {

    public ImageCache(int imageSize) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Creates (allocates) the image for key and caches it. */
    public void load(String key) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Empty if the image was never loaded or the GC has cleared it. */
    public Optional<byte[]> get(String key) {
        throw new UnsupportedOperationException("TODO");
    }

    /** How many images are still reachable. */
    public int alive() {
        throw new UnsupportedOperationException("TODO");
    }
}
