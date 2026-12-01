package pl.mini.validation.constraints;

import java.lang.annotation.ElementType;
import java.lang.annotation.Target;

/**
 * The number is within [min, max].
 * TODO (stage 1): @Retention — without it reflection does not see the annotation.
 */
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER, ElementType.TYPE_USE})
public @interface Range {
    long min() default Long.MIN_VALUE;

    long max() default Long.MAX_VALUE;

    String message() default "{range.out}";
}
