package pl.mini.validation.constraints;

import java.lang.annotation.ElementType;
import java.lang.annotation.Target;

/**
 * The string is not null and not only whitespace.
 * TODO (stage 1): @Retention — without it reflection does not see the annotation.
 */
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER, ElementType.TYPE_USE})
public @interface NotBlank {
    String message() default "{notblank}";
}
