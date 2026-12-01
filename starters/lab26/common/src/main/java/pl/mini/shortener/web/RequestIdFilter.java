package pl.mini.shortener.web;

/** Takes X-Request-Id or generates one, puts it into the MDC, returns it in the response, clears the MDC in finally. */
public class RequestIdFilter {
    // TODO (stage 4): extend com.sun.net.httpserver.Filter
}
