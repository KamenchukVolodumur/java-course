package pl.mini.kv.proto;

import java.net.ProtocolException;

/** A response: OK (value or empty; for KEYS the keys joined with a line feed), NOT_FOUND, ERROR (UTF-8 message). */
public sealed interface Response {

    record Ok(byte[] value) implements Response { }

    record NotFound() implements Response { }

    record Error(String message) implements Response { }

    /** A switch over this (or override it in each record). */
    default Frame toFrame() {
        throw new UnsupportedOperationException("TODO");
    }

    static Response from(Frame frame) throws ProtocolException {
        throw new UnsupportedOperationException("TODO");
    }
}
