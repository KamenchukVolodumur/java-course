package pl.mini.shortener.service;

import pl.mini.shortener.domain.Click;
import pl.mini.shortener.domain.ShortLink;

/** Counts redirects per code in memory (thread-safe). */
public class StatsListener implements ClickListener {

    @Override
    public void onClick(ShortLink link, Click click) {
        throw new UnsupportedOperationException("TODO");
    }

    public long clicks(String code) {
        throw new UnsupportedOperationException("TODO");
    }
}
