package pl.mini.flights.async;

import java.util.concurrent.Executor;

/** A BlockingQueue&lt;Runnable&gt;, a take() -&gt; run() loop on one named thread, stopped with a poison pill in close(). */
public class EventLoop implements Executor, AutoCloseable {

    public EventLoop(String threadName) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Queues the task; the loop's thread runs tasks one at a time, in arrival order. */
    public void post(Runnable task) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void execute(Runnable command) {
        post(command);
    }

    /** Runs the tasks posted so far, then stops the thread and waits for it. */
    @Override
    public void close() throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
