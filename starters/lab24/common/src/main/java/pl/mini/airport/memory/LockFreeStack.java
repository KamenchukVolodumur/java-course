package pl.mini.airport.memory;

import java.util.Optional;

/** A Treiber stack on AtomicReference&lt;Node&lt;T&gt;&gt;, without locks. */
public class LockFreeStack<T> {

    public void push(T value) {
        throw new UnsupportedOperationException("TODO");
    }

    public Optional<T> pop() {
        throw new UnsupportedOperationException("TODO");
    }
}
