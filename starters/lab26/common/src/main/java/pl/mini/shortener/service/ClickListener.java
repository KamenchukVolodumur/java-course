package pl.mini.shortener.service;

import pl.mini.shortener.domain.Click;
import pl.mini.shortener.domain.ShortLink;

/** Observer: notified after every redirect. */
@FunctionalInterface
public interface ClickListener {

    void onClick(ShortLink link, Click click);
}
