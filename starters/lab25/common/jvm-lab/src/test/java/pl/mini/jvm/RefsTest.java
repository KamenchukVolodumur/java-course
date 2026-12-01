package pl.mini.jvm;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

/** Runs with -Xmx64m (see jvm-lab/pom.xml). The GC is not deterministic, so the tests keep asking for it in a loop. */
@Timeout(60)
class RefsTest {

    private static void gcUntil(java.util.function.BooleanSupplier condition) throws InterruptedException {
        for (int i = 0; i < 50 && !condition.getAsBoolean(); i++) {
            System.gc();
            Thread.sleep(100);
        }
    }

    @Test
    @Tag("stage4")
    void softReferencesAreClearedInsteadOfOutOfMemory() {
        ImageCache cache = new ImageCache(1 << 20);
        for (int i = 0; i < 300; i++) cache.load("img-" + i);
        assertTrue(cache.alive() < 300, "300 MB cannot stay reachable in a 64 MB heap");
        assertTrue(cache.get("missing").isEmpty());
        cache.load("fresh");
        cache.get("fresh").ifPresent(b -> assertEquals(1 << 20, b.length));
    }

    @Test
    @Tag("stage4")
    void weakHashMapForgetsCollectedKeys() throws InterruptedException {
        Object key = new Object();
        Refs.attach(key, "metadata");
        assertTrue(Refs.metadataCount() >= 1);
        int before = Refs.metadataCount();
        key = null;
        gcUntil(() -> Refs.metadataCount() < before);
        assertEquals(before - 1, Refs.metadataCount());
    }

    @Test
    @Tag("stage4")
    void phantomReferenceNotifiesAboutCollection() throws InterruptedException {
        CountDownLatch released = new CountDownLatch(1);
        Object owner = new byte[1024];
        Refs.onCollected(owner, released::countDown);
        assertEquals(1, released.getCount());
        owner = null;
        gcUntil(() -> released.getCount() == 0);
        assertTrue(released.await(5, TimeUnit.SECONDS));
    }
}
