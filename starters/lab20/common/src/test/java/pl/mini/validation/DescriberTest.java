package pl.mini.validation;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class DescriberTest {

    public static class Repository<T, ID> {
        public Optional<T> findById(ID id) { return Optional.empty(); }
    }

    public static final class UserRepository extends Repository<String, Long> implements AutoCloseable {
        private final Map<Long, String> storage = new HashMap<>();

        public UserRepository(List<String> seed) { }

        @Override
        public Optional<String> findById(Long id) { return Optional.ofNullable(storage.get(id)); }

        @Override
        public void close() { }
    }

    @Test
    @Tag("stage2")
    void describesGenericSignatures() {
        String d = ObjectDescriber.describe(UserRepository.class);
        List<String> lines = d.lines().map(String::strip).toList();
        assertTrue(lines.get(0).startsWith("public static final class "), lines.get(0));
        assertTrue(d.contains("extends pl.mini.validation.DescriberTest$Repository<java.lang.String, java.lang.Long>"), d);
        assertTrue(d.contains("implements java.lang.AutoCloseable"), d);
        assertTrue(lines.contains("private final java.util.Map<java.lang.Long, java.lang.String> storage"), d);
        assertTrue(lines.contains("public UserRepository(java.util.List<java.lang.String>)"), d);
        assertTrue(lines.contains("public java.util.Optional<java.lang.String> findById(java.lang.Long)"), d);
        assertTrue(lines.contains("public void close()"), d);
        assertTrue(lines.indexOf("public void close()") < lines.indexOf("public java.util.Optional<java.lang.String> findById(java.lang.Long)"),
                "methods are sorted by name");
        assertEquals(1, lines.stream().filter(l -> l.contains(" findById(")).count(), "the bridge method is skipped");
    }
}
