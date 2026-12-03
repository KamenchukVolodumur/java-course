package pl.mini.img.native_;

import pl.mini.img.layout.Image;

import java.nio.file.Path;
import java.util.function.IntConsumer;

/**
 * A wrapper over the imgproc library: its own Arena.ofShared() and SymbolLookup.libraryLookup(path, arena);
 * no MethodHandle or MemorySegment leaks into the public API.
 */
public class ImgProc implements AutoCloseable {

    public record Point(int x, int y) { }

    public ImgProc(Path library) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Blurs the image in place with the C blur function; progress gets the completion percentage every 10% of the rows.
     * progress is called through an upcall created in a confined arena for the duration of the call;
     * an error code (radius &lt; 1) -&gt; exception.
     */
    public void blur(Image img, int radius, IntConsumer progress) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The brightness histogram: element i is the number of pixels with brightness i (0..255).
     * int32_t[256] allocated in a temporary arena and copied into an int[].
     */
    public int[] histogram(Image img) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The coordinates of the brightest pixel. Two int32_t* output parameters. */
    public Point brightest(Image img) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The library's version string from imgproc_version(). */
    public String version() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() {
        throw new UnsupportedOperationException("TODO");
    }
}
