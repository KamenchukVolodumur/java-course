package pl.mini.builder.processor;

import javax.annotation.processing.AbstractProcessor;
import javax.annotation.processing.RoundEnvironment;
import javax.annotation.processing.SupportedAnnotationTypes;
import javax.lang.model.SourceVersion;
import javax.lang.model.element.TypeElement;
import java.util.Set;

/**
 * Generates XBuilder for every class or record annotated with @GenerateBuilder:
 * a field and a fluent setter per component/field, build() with the @Required checks
 * ("number is required"), and static from(X source) for records. Errors go through the Messager and point at the element:
 * &#64;Required on a primitive, a nested or private class, a class without a public constructor taking all fields in order.
 */
@SupportedAnnotationTypes("pl.mini.builder.GenerateBuilder")
public final class BuilderProcessor extends AbstractProcessor {

    @Override
    public SourceVersion getSupportedSourceVersion() {
        return SourceVersion.latestSupported();
    }

    @Override
    public boolean process(Set<? extends TypeElement> annotations, RoundEnvironment env) {
        throw new UnsupportedOperationException("TODO");
    }
}
