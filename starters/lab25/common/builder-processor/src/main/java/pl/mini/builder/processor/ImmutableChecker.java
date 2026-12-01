package pl.mini.builder.processor;

import javax.annotation.processing.AbstractProcessor;
import javax.annotation.processing.RoundEnvironment;
import javax.annotation.processing.SupportedAnnotationTypes;
import javax.lang.model.SourceVersion;
import javax.lang.model.element.TypeElement;
import java.util.Set;

/**
 * For @Immutable: the class is final (a record is), all fields private final; field types are primitives, String,
 * wrappers, java.time.*, enums or other @Immutable types. List/Set/Map -&gt; a WARNING; arrays and anything else -&gt; an ERROR
 * pointing at the field.
 */
@SupportedAnnotationTypes("pl.mini.builder.Immutable")
public final class ImmutableChecker extends AbstractProcessor {

    @Override
    public SourceVersion getSupportedSourceVersion() {
        return SourceVersion.latestSupported();
    }

    @Override
    public boolean process(Set<? extends TypeElement> annotations, RoundEnvironment env) {
        throw new UnsupportedOperationException("TODO");
    }
}
