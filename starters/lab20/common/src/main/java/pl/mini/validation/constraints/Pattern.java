package pl.mini.validation.constraints;

import java.lang.annotation.ElementType;
import java.lang.annotation.Repeatable;
import java.lang.annotation.Target;

/**
 * The string matches the regular expression; repeatable.
 * TODO (stage 1): @Retention — without it reflection does not see the annotation.
 */
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER, ElementType.TYPE_USE})
@Repeatable(Patterns.class)
public @interface Pattern {
    String regexp();

    String message() default "{pattern.mismatch}";
}
