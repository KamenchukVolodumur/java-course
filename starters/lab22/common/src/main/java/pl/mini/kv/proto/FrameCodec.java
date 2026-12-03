package pl.mini.kv.proto;

import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.ProtocolException;
import java.nio.ByteBuffer;
import java.util.Optional;

public final class FrameCodec {
    private FrameCodec() { }

    /** Writes the frame to the stream: int length + byte type + payload. */
    public static void write(DataOutputStream out, Frame frame) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Reads one whole frame (readInt + readFully). Returns null on a clean end of stream before a frame;
     * a length below 1 or above Frame.MAX_LENGTH -&gt; ProtocolException.
     */
    public static Frame read(DataInputStream in) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** A buffer ready for reading (flipped) with the whole frame. */
    public static ByteBuffer encode(Frame frame) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * For NIO: buf is in read mode. If it holds a whole frame, consumes it and returns it;
     * otherwise leaves the position unchanged and returns empty. A bad length -&gt; ProtocolException.
     */
    public static Optional<Frame> tryDecode(ByteBuffer buf) throws ProtocolException {
        throw new UnsupportedOperationException("TODO");
    }
}
