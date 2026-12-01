package pl.mini.shortener.repository;

import pl.mini.shortener.domain.Click;

public interface ClickRepository {

    void record(Click click);

    long count(String code);
}
