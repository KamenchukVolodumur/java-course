package pl.mini.validation;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Locale;

/**
 * Stage 2: classes (all fields including private and inherited) and records (components through the accessor),
 * nested @Validated types (path "address.city"), TYPE_USE on list elements (path "tags[2]").
 * Stage 4: messages "{key}" are resolved through the ResourceBundle "ValidationMessages" for the locale with
 * {min}, {max}, {regexp} substituted; a message without braces is used as is.
 * Extra constraints come from ServiceLoader&lt;ConstraintProvider&gt;.
 */
public class Validator {

    public Validator(Locale locale) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Checks every constraint on the object's fields and returns the list of violations; a valid object -&gt;
     * an empty list. A User with age = 200 and @Range(min = 0, max = 150) -&gt; one violation with path "age"
     * and invalidValue 200.
     */
    public List<Violation> validate(Object obj) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Checks the arguments args of a call to method against the annotations on its parameters; the path is the parameter name. */
    public List<Violation> validateParameters(Method method, Object[] args) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Validates several objects and returns all their violations in one list.
     * TODO (stage 1): @SafeVarargs — explain which warning it removes.
     */
    public final <T> List<Violation> validateAll(T... objects) {
        throw new UnsupportedOperationException("TODO");
    }

    /** TODO (stage 1): @Deprecated(since = "2.0", forRemoval = true). */
    public boolean check(Object obj) {
        return validate(obj).isEmpty();
    }
}
