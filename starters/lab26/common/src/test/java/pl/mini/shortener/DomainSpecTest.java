package pl.mini.shortener;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import pl.mini.shortener.domain.*;
import pl.mini.shortener.repository.CachingLinkReader;
import pl.mini.shortener.repository.InMemoryLinkRepository;
import pl.mini.shortener.repository.LinkReader;
import pl.mini.shortener.service.*;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.*;

/** The instructor's check of stage 1. Your own tests (stage 2: Mockito, @Nested, @TempDir, ...) go next to it. */
@Tag("stage1")
class DomainSpecTest {

    static final Instant NOW = Instant.parse("2025-07-01T10:00:00Z");
    static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    @ParameterizedTest
    @CsvSource({"0, 0", "61, z", "62, 10", "3843, zz", "9223372036854775807, AzL8n0Y58m7"})
    void base62(long n, String code) {
        assertThat(Base62.encode(n)).isEqualTo(code);
        assertThat(Base62.decode(code)).isEqualTo(n);
    }

    @Test
    void base62RejectsBadInput() {
        assertThatThrownBy(() -> Base62.decode("ab!")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Base62.decode("")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void shortenRequestValidation() {
        ShortenRequest r = ShortenRequest.builder("https://example.com/a").alias("promo_1").ttl(Duration.ofDays(7)).build();
        assertThat(r.url()).isEqualTo("https://example.com/a");
        assertThat(r.alias()).contains("promo_1");
        assertThat(r.ttl()).contains(Duration.ofDays(7));
        assertThat(ShortenRequest.builder("http://x.org").build().alias()).isEmpty();
        assertThatThrownBy(() -> ShortenRequest.builder("ftp://x.org").build()).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ShortenRequest.builder("not a url").build()).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ShortenRequest.builder("https://x.org").alias("ab").build()).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ShortenRequest.builder("https://x.org").alias("bad alias").build()).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void codeGenerators() {
        assertThat(CodeGenerators.fromConfig("random").next("https://x.org")).matches("[0-9A-Za-z]{7}");
        CodeGenerator seq = CodeGenerators.fromConfig("sequential");
        assertThat(List.of(seq.next("a"), seq.next("b"))).containsExactly("1", "2");
        CodeGenerator hash = CodeGenerators.fromConfig("hash");
        assertThat(hash.next("https://x.org")).hasSize(8).isEqualTo(hash.next("https://x.org"));
        assertThat(hash.next("https://x.org")).isNotEqualTo(hash.next("https://y.org"));
        assertThatThrownBy(() -> CodeGenerators.fromConfig("magic")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void expiry() {
        ShortLink link = new ShortLink(1L, "a", "https://x.org", NOW, NOW.plusSeconds(60), 0);
        assertThat(link.isExpired(CLOCK)).isFalse();
        assertThat(link.isExpired(Clock.offset(CLOCK, Duration.ofMinutes(2)))).isTrue();
        assertThat(new ShortLink(1L, "a", "https://x.org", NOW, null, 0).isExpired(Clock.offset(CLOCK, Duration.ofDays(9999)))).isFalse();
    }

    @Test
    void cachingDecorator() {
        AtomicInteger calls = new AtomicInteger();
        ShortLink link = new ShortLink(1L, "a", "https://x.org", NOW, null, 0);
        LinkReader slow = code -> { calls.incrementAndGet(); return code.equals("a") ? Optional.of(link) : Optional.empty(); };
        CachingLinkReader cache = new CachingLinkReader(slow, 2);
        assertThat(cache.findByCode("a")).contains(link);
        assertThat(cache.findByCode("a")).contains(link);
        assertThat(calls).hasValue(1);
        cache.findByCode("missing");
        cache.findByCode("missing");
        assertThat(calls).hasValue(3);
        cache.evict("a");
        cache.findByCode("a");
        assertThat(calls).hasValue(4);
    }

    @Test
    void lruEvictsTheOldest() {
        AtomicInteger calls = new AtomicInteger();
        LinkReader slow = code -> { calls.incrementAndGet(); return Optional.of(new ShortLink(1L, code, "https://x.org", NOW, null, 0)); };
        CachingLinkReader cache = new CachingLinkReader(slow, 2);
        cache.findByCode("a");
        cache.findByCode("b");
        cache.findByCode("a");
        cache.findByCode("c");
        assertThat(calls).hasValue(3);
        cache.findByCode("a");
        assertThat(calls).as("a was used recently and stays").hasValue(3);
        cache.findByCode("b");
        assertThat(calls).as("b was the least recently used").hasValue(4);
    }

    @Test
    void linkServiceFlow() {
        InMemoryLinkRepository repo = new InMemoryLinkRepository();
        LinkService service = new LinkService(repo, repo, new SequentialCodeGenerator(100), CLOCK);
        List<String> seen = new ArrayList<>();
        StatsListener stats = new StatsListener();
        service.addListener((l, c) -> { throw new IllegalStateException("broken listener"); });
        service.addListener((l, c) -> seen.add(c.code() + " from " + c.referrer()));
        service.addListener(stats);

        ShortLink promo = service.shorten(ShortenRequest.builder("https://example.com/long").alias("promo").ttl(Duration.ofDays(7)).build());
        assertThat(promo.id()).isNotNull();
        assertThat(promo.code()).isEqualTo("promo");
        assertThat(promo.expiresAt()).isEqualTo(NOW.plus(Duration.ofDays(7)));
        ShortLink generated = service.shorten(ShortenRequest.builder("https://example.com/other").build());
        assertThat(generated.code()).isEqualTo(Base62.encode(100));
        assertThat(generated.expiresAt()).isNull();

        assertThatThrownBy(() -> service.shorten(ShortenRequest.builder("https://a.org").alias("promo").build()))
                .isInstanceOf(AliasTakenException.class);
        assertThat(service.resolve("promo", "google.com").url()).isEqualTo("https://example.com/long");
        assertThat(seen).containsExactly("promo from google.com");
        assertThat(stats.clicks("promo")).isEqualTo(1);
        assertThatThrownBy(() -> service.resolve("nope", null)).isInstanceOf(LinkNotFoundException.class);
        assertThat(service.delete("promo")).isTrue();
        assertThatThrownBy(() -> service.resolve("promo", null)).isInstanceOf(LinkNotFoundException.class);
    }

    @Test
    void expiredLinksAreGone() {
        InMemoryLinkRepository repo = new InMemoryLinkRepository();
        new LinkService(repo, repo, new SequentialCodeGenerator(1), CLOCK)
                .shorten(ShortenRequest.builder("https://x.org").alias("old").ttl(Duration.ofHours(1)).build());
        LinkService later = new LinkService(repo, repo, new SequentialCodeGenerator(1), Clock.offset(CLOCK, Duration.ofHours(2)));
        assertThatThrownBy(() -> later.resolve("old", null)).isInstanceOf(LinkExpiredException.class);
    }
}
