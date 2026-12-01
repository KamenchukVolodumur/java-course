package pl.mini.kv.proto;

import java.net.ProtocolException;

/** A request. PUT payload: short key length, key (UTF-8), value; the other payloads are the UTF-8 key/prefix. */
public sealed interface Command {

    record Get(String key) implements Command { }

    record Put(String key, byte[] value) implements Command { }

    record Del(String key) implements Command { }

    record Keys(String prefix) implements Command { }

    /** A switch over this (or override it in each record). */
    default Frame toFrame() {
        throw new UnsupportedOperationException("TODO");
    }

    /** An unknown type -&gt; ProtocolException. */
    static Command from(Frame frame) throws ProtocolException {
        throw new UnsupportedOperationException("TODO");
    }
}
