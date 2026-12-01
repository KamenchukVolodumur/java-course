package pl.mini.validation;

import java.lang.annotation.Annotation;

@FunctionalInterface
public interface ConstraintCheck {

    /** null values are passed too; return true if the value satisfies the annotation. */
    boolean isValid(Object value, Annotation annotation);
}
