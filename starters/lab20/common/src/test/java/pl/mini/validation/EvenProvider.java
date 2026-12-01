package pl.mini.validation;

import java.lang.annotation.Annotation;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** A constraint "from a plugin": registered in src/test/resources/META-INF/services. */
public class EvenProvider implements ConstraintProvider {

    @Retention(RetentionPolicy.RUNTIME)
    @Target({ElementType.FIELD, ElementType.RECORD_COMPONENT})
    public @interface Even {
        String message() default "must be even";
    }

    public record Box(@Even int n) { }

    @Override
    public Class<? extends Annotation> annotation() {
        return Even.class;
    }

    @Override
    public ConstraintCheck check() {
        return (value, annotation) -> value instanceof Integer i && i % 2 == 0;
    }
}
