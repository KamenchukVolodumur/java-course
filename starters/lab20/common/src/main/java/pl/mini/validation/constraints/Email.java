package pl.mini.validation.constraints;

import java.lang.annotation.ElementType;
import java.lang.annotation.Target;

/**
 * A composed annotation: TODO (stage 1) annotate it with @NotBlank and @Pattern(regexp = "...", message = "{email.invalid}")
 * and give it the same @Retention as the other constraints.
 */
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER, ElementType.TYPE_USE})
public @interface Email {
}
