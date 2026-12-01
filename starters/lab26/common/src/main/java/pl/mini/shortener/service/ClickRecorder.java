package pl.mini.shortener.service;

import pl.mini.shortener.domain.Click;
import pl.mini.shortener.domain.ShortLink;
import pl.mini.shortener.repository.ClickRepository;

/** Writes every click into a ClickRepository. */
public class ClickRecorder implements ClickListener {

    public ClickRecorder(ClickRepository clicks) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void onClick(ShortLink link, Click click) {
        throw new UnsupportedOperationException("TODO");
    }
}
