package pl.mini.jvm;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Given: a "server" that handles requests forever. Stage 4: add three leaks, each enabled by a flag
 * (a static listener list, a HashMap key with a changing hashCode, a ThreadLocal buffer in a pool without remove()),
 * find them with jstat / jcmd / a heap dump, then fix them.
 */
public class LeakyServer {

    record Request(long id, String payload) { }

    /** A bounded queue + CallerRunsPolicy: the request queue itself does not grow without limit. */
    private final ThreadPoolExecutor pool = new ThreadPoolExecutor(4, 4, 0, TimeUnit.MILLISECONDS,
            new ArrayBlockingQueue<>(1_000), new ThreadPoolExecutor.CallerRunsPolicy());

    void handle(Request r) {
        // TODO (stage 4): the leaks go here, each behind a flag
        String response = r.payload().toUpperCase();
        if (response.isEmpty()) System.out.println("empty request " + r.id());
    }

    public static void main(String[] args) throws InterruptedException {
        LeakyServer server = new LeakyServer();
        for (long id = 0; ; id++) {
            long n = id;
            server.pool.execute(() -> server.handle(new Request(n, "request " + n)));
            if (id % 10_000 == 0) Thread.sleep(10);
        }
    }
}
