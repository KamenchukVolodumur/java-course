package pl.mini.shortener.web;

import pl.mini.shortener.service.LinkService;
import pl.mini.shortener.service.StatsListener;

import java.io.IOException;

/**
 * com.sun.net.httpserver.HttpServer with a virtual-thread executor:
 * POST /api/links -&gt; 201 + Location, GET /{code} -&gt; 302, GET /api/links/{code}/stats -&gt; 200,
 * DELETE /api/links/{code} -&gt; 204; errors 400/404/409/410/415/500 as {"error", "message", "requestId"}.
 */
public class HttpApi {

    public HttpApi(LinkService service, StatsListener stats) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Port 0 = any free port; returns the actual port. */
    public int start(int port) throws IOException {
        throw new UnsupportedOperationException("TODO");
    }

    public void stop() {
        throw new UnsupportedOperationException("TODO");
    }
}
