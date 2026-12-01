package pl.mini.img.layout;

import java.lang.foreign.MemoryLayout;
import java.lang.foreign.StructLayout;
import java.lang.foreign.UnionLayout;

/**
 * typedef struct { uint8_t r, g, b, a; } Pixel;                       // 4 bytes
 * typedef union { uint32_t rgba; Pixel parts; } Color;                // 4 bytes
 * typedef struct { int32_t width, height; uint8_t channels; Pixel *data; } Image;   // 24 bytes, data at 16
 */
public final class Layouts {
    private Layouts() { }

    // TODO (stage 2): replace the placeholders with structLayout / unionLayout (names "r", "g", "b", "a", "rgba",
    //  "parts", "width", "height", "channels", "data"; an explicit paddingLayout(7) before "data")
    public static final StructLayout PIXEL = MemoryLayout.structLayout();
    public static final UnionLayout COLOR = MemoryLayout.unionLayout();
    public static final StructLayout IMAGE = MemoryLayout.structLayout();

    /** Writes rgba into a Color union and reads parts.r, parts.g, parts.b, parts.a (0..255). */
    public static Pixel colorParts(int rgba) {
        throw new UnsupportedOperationException("TODO");
    }
}
