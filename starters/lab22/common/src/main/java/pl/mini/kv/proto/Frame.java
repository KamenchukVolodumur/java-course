package pl.mini.kv.proto;

import java.util.Arrays;

/** Given. On the wire: [int length][byte type][payload: length - 1 bytes]. */
public record Frame(byte type, byte[] payload) {

    public static final byte GET = 1;
    public static final byte PUT = 2;
    public static final byte DEL = 3;
    public static final byte KEYS = 4;
    public static final byte OK = 100;
    public static final byte NOT_FOUND = 101;
    public static final byte ERROR = 102;

    /** The maximum length (type + payload); longer frames are rejected. */
    public static final int MAX_LENGTH = 1 << 20;

    @Override
    public boolean equals(Object o) {
        return o instanceof Frame f && f.type == type && Arrays.equals(f.payload, payload);
    }

    @Override
    public int hashCode() {
        return 31 * type + Arrays.hashCode(payload);
    }

    @Override
    public String toString() {
        return "Frame[type=" + type + ", " + payload.length + " bytes]";
    }
}
