package pl.mini.di;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.lang.reflect.Proxy;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

class ContainerTest {

    interface Clock { long now(); }

    @Component
    static class FixedClock implements Clock {
        public long now() { return 42; }
    }

    @Component
    static class Repo {
        final Clock clock;

        @Inject
        Repo(Clock clock) { this.clock = clock; }

        Repo() { this(null); }
    }

    @Component
    static class Service {
        final Repo repo;
        boolean initialized;
        @Value("app.name")
        private String name;
        @Value("app.port")
        private int port;
        @Value("app.debug")
        private boolean debug;
        @Value("app.timeout")
        private Duration timeout;
        @Value("app.max")
        private long max;

        public Service(Repo repo) { this.repo = repo; }

        @PostConstruct
        private void init() { initialized = name != null; }
    }

    @Component
    static class A {
        @Inject
        A(B b) { }
    }

    @Component
    static class B {
        @Inject
        B(A a) { }
    }

    @Timed
    public interface UserService {
        String register(String login);
    }

    @Component
    static class UserServiceImpl implements UserService {
        public String register(String login) {
            if (login.isBlank()) throw new IllegalArgumentException("blank login");
            return "user:" + login;
        }
    }

    private Path props(Path dir) throws IOException {
        return Files.writeString(dir.resolve("app.properties"),
                "app.name=demo\napp.port=8080\napp.debug=true\napp.timeout=PT5S\napp.max=10000000000\n");
    }

    @Test
    @Tag("stage3")
    void constructorInjectionAndSingletons(@TempDir Path dir) throws IOException {
        Container c = new Container().bind(Clock.class, FixedClock.class).properties(props(dir))
                .scan(Service.class, Repo.class, FixedClock.class);
        Service s = c.get(Service.class);
        assertSame(s, c.get(Service.class));
        assertSame(s.repo, c.get(Repo.class));
        assertEquals(42, s.repo.clock.now(), "the @Inject constructor and bind");
        assertSame(s.repo.clock, c.get(Clock.class));
    }

    @Test
    @Tag("stage3")
    void valuesAndPostConstruct(@TempDir Path dir) throws IOException {
        Container c = new Container().bind(Clock.class, FixedClock.class).properties(props(dir))
                .scan(Service.class, Repo.class, FixedClock.class);
        Service s = c.get(Service.class);
        assertEquals("demo", s.name);
        assertEquals(8080, s.port);
        assertTrue(s.debug);
        assertEquals(Duration.ofSeconds(5), s.timeout);
        assertEquals(10_000_000_000L, s.max);
        assertTrue(s.initialized, "@PostConstruct runs after the @Value injection");
    }

    @Test
    @Tag("stage3")
    void cyclesAreDetected() {
        Container c = new Container().scan(A.class, B.class);
        IllegalStateException e = assertThrows(IllegalStateException.class, () -> c.get(A.class));
        assertEquals("dependency cycle: A -> B -> A", e.getMessage());
    }

    @Test
    @Tag("stage3")
    void unknownTypes() {
        assertThrows(IllegalArgumentException.class, () -> new Container().get(Repo.class));
    }

    @Test
    @Tag("stage3")
    void timedInterfacesGetAProxy() {
        Container c = new Container().bind(UserService.class, UserServiceImpl.class).scan(UserServiceImpl.class);
        UserService s = c.get(UserService.class);
        assertTrue(Proxy.isProxyClass(s.getClass()));
        assertEquals("user:ann", s.register("ann"));
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () -> s.register(" "));
        assertEquals("blank login", e.getMessage(), "unwrapped from InvocationTargetException");
    }
}
