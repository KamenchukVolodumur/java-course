package pl.mini.img.layout;

import java.io.IOException;
import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.nio.file.Path;

/** An Image struct and a separate pixel array (sequenceLayout(w * h, PIXEL)) in native memory. */
public class Image {

    /** Allocates the struct and the pixels, writes width, height, channels = 4 and the data pointer. */
    public static Image allocate(Arena arena, int width, int height) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The Image struct itself (to pass to native code). */
    public MemorySegment struct() { throw new UnsupportedOperationException("TODO"); }

    /** Read through the struct's VarHandle. */
    public int width() { throw new UnsupportedOperationException("TODO"); }

    public int height() { throw new UnsupportedOperationException("TODO"); }

    /** The data pointer read back from the struct and extended with reinterpret(w * h * 4). */
    public MemorySegment pixels() { throw new UnsupportedOperationException("TODO"); }

    public Pixel get(int x, int y) { throw new UnsupportedOperationException("TODO"); }

    public void set(int x, int y, Pixel p) { throw new UnsupportedOperationException("TODO"); }

    public void fill(Pixel p) { throw new UnsupportedOperationException("TODO"); }

    /** Any horizontal gradient: r grows from 0 at x = 0 to 255 at x = width - 1. */
    public void gradient() { throw new UnsupportedOperationException("TODO"); }

    /** r = g = b = round(0.299 R + 0.587 G + 0.114 B); alpha unchanged. */
    public void grayscale() { throw new UnsupportedOperationException("TODO"); }

    /** 255 - channel for r, g, b; alpha unchanged. */
    public void invert() { throw new UnsupportedOperationException("TODO"); }

    /** "P6\n&lt;w&gt; &lt;h&gt;\n255\n" + RGB bytes, written with FileChannel.write(segment.asByteBuffer()). */
    public void writePpm(Path file) throws IOException { throw new UnsupportedOperationException("TODO"); }
}
