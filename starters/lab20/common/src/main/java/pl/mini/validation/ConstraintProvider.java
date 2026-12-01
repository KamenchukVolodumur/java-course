package pl.mini.validation;

import java.lang.annotation.Annotation;

/** Found with ServiceLoader (stage 4): an extra constraint without changes to the Validator. */
public interface ConstraintProvider {

    Class<? extends Annotation> annotation();

    ConstraintCheck check();
}
