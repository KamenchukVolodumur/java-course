package pl.mini.shortener;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import pl.mini.shortener.repository.InMemoryLinkRepository;
import pl.mini.shortener.service.LinkService;
import pl.mini.shortener.service.SequentialCodeGenerator;
import pl.mini.shortener.service.StatsListener;
import pl.mini.shortener.web.HttpApi;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;

import static org.assertj.core.api.Assertions.assertThat;

/** The instructor's end-to-end check of stage 4 through java.net.http.HttpClient. */
@Tag("stage4")
class HttpSpecTest {

    HttpApi api;
    String base;
    final HttpClient client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build();

    @BeforeEach
    void start() throws Exception {
        InMemoryLinkRepository repo = new InMemoryLinkRepository();
        LinkService service = new LinkService(repo, repo, new SequentialCodeGenerator(1), Clock.systemUTC());
        StatsListener stats = new StatsListener();
        service.addListener(stats);
        api = new HttpApi(service, stats);
        base = "http://localhost:" + api.start(0);
    }

    @AfterEach
    void stop() {
        api.stop();
    }

    private HttpResponse<String> send(String method, String path, String contentType, String body) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(base + path)).header("X-Request-Id", "test-42");
        if (contentType != null) b.header("Content-Type", contentType);
        b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void endToEnd() throws Exception {
        var created = send("POST", "/api/links", "application/json", "{\"url\": \"https://example.com/very/long\", \"alias\": \"promo\", \"ttlDays\": 7}");
        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(created.headers().firstValue("Location")).contains("/promo");
        assertThat(created.body().replaceAll("\\s", "")).contains("\"code\":\"promo\"").contains("\"shortUrl\":\"" + base + "/promo\"");
        assertThat(created.headers().firstValue("X-Request-Id")).contains("test-42");

        var redirect = send("GET", "/promo", null, null);
        assertThat(redirect.statusCode()).isIn(301, 302);
        assertThat(redirect.headers().firstValue("Location")).contains("https://example.com/very/long");

        var stats = send("GET", "/api/links/promo/stats", null, null);
        assertThat(stats.statusCode()).isEqualTo(200);
        assertThat(stats.body().replaceAll("\\s", "")).contains("\"clicks\":1");

        assertThat(send("DELETE", "/api/links/promo", null, null).statusCode()).isEqualTo(204);
        assertThat(send("GET", "/promo", null, null).statusCode()).isEqualTo(404);
    }

    @Test
    void errors() throws Exception {
        var bad = send("POST", "/api/links", "application/json", "{\"url\": \"ftp://nope\"}");
        assertThat(bad.statusCode()).isEqualTo(400);
        assertThat(bad.body().replaceAll("\\s", "")).contains("\"error\":").contains("\"requestId\":\"test-42\"");
        assertThat(send("POST", "/api/links", "application/json", "{not json").statusCode()).isEqualTo(400);
        assertThat(send("POST", "/api/links", "text/plain", "https://example.com").statusCode()).isEqualTo(415);
        assertThat(send("POST", "/api/links", "application/json", "{\"url\": \"https://a.org\", \"alias\": \"dup\"}").statusCode()).isEqualTo(201);
        assertThat(send("POST", "/api/links", "application/json", "{\"url\": \"https://b.org\", \"alias\": \"dup\"}").statusCode()).isEqualTo(409);
        assertThat(send("GET", "/api/links/none/stats", null, null).statusCode()).isEqualTo(404);
    }
}
