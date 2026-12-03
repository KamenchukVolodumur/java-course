package pl.mini.airport.memory;

import java.util.Optional;

/** A Treiber stack on AtomicReference&lt;Node&lt;T&gt;&gt;, without locks. */
public class LockFreeStack<T> {

    /** Puts value on top. */
    public void push(T value) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Removes and returns the top element; an empty stack -&gt; Optional.empty(). */
    public Optional<T> pop() {
        throw new UnsupportedOperationException("TODO");
    }
}
