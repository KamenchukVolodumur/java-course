package pl.mini.validation.constraints;

import java.lang.annotation.ElementType;
import java.lang.annotation.Target;

/**
 * String length / collection size within [min, max].
 * TODO (stage 1): @Retention — without it reflection does not see the annotation.
 */
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER, ElementType.TYPE_USE})
public @interface Size {
    int min() default 0;

    int max();

    String message() default "{size.out}";
}
