package pl.mini.validation.constraints;

import java.lang.annotation.ElementType;
import java.lang.annotation.Target;

/** The container of the repeatable @Pattern. TODO (stage 1): @Retention (at least as long as @Pattern's). */
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER, ElementType.TYPE_USE})
public @interface Patterns {
    Pattern[] value();
}
