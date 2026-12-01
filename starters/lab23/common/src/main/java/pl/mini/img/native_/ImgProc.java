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

    /** progress is called through an upcall created in a confined arena for the duration of the call; an error code -&gt; exception. */
    public void blur(Image img, int radius, IntConsumer progress) {
        throw new UnsupportedOperationException("TODO");
    }

    /** int32_t[256] allocated in a temporary arena and copied into an int[]. */
    public int[] histogram(Image img) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Two int32_t* output parameters. */
    public Point brightest(Image img) {
        throw new UnsupportedOperationException("TODO");
    }

    public String version() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() {
        throw new UnsupportedOperationException("TODO");
    }
}
