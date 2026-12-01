package pl.mini.img.memory;

import java.nio.ByteOrder;

public final class Bits {
    private Bits() { }

    /** Writes a JAVA_FLOAT and reads a JAVA_INT from the same segment: 1.0f -&gt; 0x3F800000. */
    public static int floatBits(float f) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The 4 bytes of value written with JAVA_INT.withOrder(order), in memory order. */
    public static byte[] bytes(int value, ByteOrder order) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Reads a JAVA_INT_UNALIGNED (native order) at an arbitrary byte offset of data. */
    public static int intAt(byte[] data, long offset) {
        throw new UnsupportedOperationException("TODO");
    }
}
