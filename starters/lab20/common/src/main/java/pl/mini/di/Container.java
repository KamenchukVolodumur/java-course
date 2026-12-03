package pl.mini.di;

import java.io.IOException;
import java.nio.file.Path;

/**
 * Stage 3. Singletons in a Map&lt;Class&lt;?&gt;, Object&gt;; the @Inject constructor (or the only public one);
 * cycles -&gt; IllegalStateException("dependency cycle: A -&gt; B -&gt; A") with simple class names;
 * @Value fields through a VarHandle, @PostConstruct through a MethodHandle; @Timed interfaces -&gt; a dynamic proxy.
 */
public class Container {

    /** Remembers which implementation to create when the interface type is requested; returns this. */
    public <T> Container bind(Class<T> type, Class<? extends T> implementation) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Loads the values for @Value from a .properties file; returns this. */
    public Container properties(Path file) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    /** Registers the classes the container will manage; returns this. */
    public Container scan(Class<?>... components) {
        throw new UnsupportedOperationException("TODO");
    }

    /** A ready object of type with all its dependencies; an unknown type (not scanned, not bound) -&gt; IllegalArgumentException. */
    public <T> T get(Class<T> type) {
        throw new UnsupportedOperationException("TODO");
    }
}
