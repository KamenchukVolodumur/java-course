package pl.mini.airport.signals;

import java.time.Duration;

public final class Parker {
    private Parker() { }

    /** An "alarm clock": starts a thread that parks until unparked; unpark is called BEFORE the thread parks. True if it woke up in time. */
    public static boolean unparkBeforePark(Duration timeout) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
