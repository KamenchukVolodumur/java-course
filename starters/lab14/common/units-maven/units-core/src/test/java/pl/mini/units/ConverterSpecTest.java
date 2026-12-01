package pl.mini.units;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** The instructor's check. Your own parameterized ConverterTest (at least 6 cases) is a separate task. */
class ConverterSpecTest {

    @Test
    void length() {
        assertEquals(3.106856, Converter.convert(5, Unit.KILOMETER, Unit.MILE), 1e-6);
        assertEquals(5280, Converter.convert(1, Unit.MILE, Unit.FOOT), 1e-9);
        assertEquals(1500, Converter.convert(1.5, Unit.KILOMETER, Unit.METER), 1e-9);
    }

    @Test
    void mass() {
        assertEquals(0.45359237, Converter.convert(1, Unit.POUND, Unit.KILOGRAM), 1e-12);
        assertEquals(2500, Converter.convert(2.5, Unit.KILOGRAM, Unit.GRAM), 1e-9);
    }

    @Test
    void temperature() {
        assertEquals(212, Converter.convert(100, Unit.CELSIUS, Unit.FAHRENHEIT), 1e-9);
        assertEquals(273.15, Converter.convert(0, Unit.CELSIUS, Unit.KELVIN), 1e-9);
        assertEquals(-40, Converter.convert(-40, Unit.FAHRENHEIT, Unit.CELSIUS), 1e-9);
        assertEquals(32, Converter.convert(273.15, Unit.KELVIN, Unit.FAHRENHEIT), 1e-9);
    }

    @Test
    void sameUnitIsIdentity() {
        assertEquals(7.25, Converter.convert(7.25, Unit.FOOT, Unit.FOOT));
    }

    @Test
    void differentCategoriesAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> Converter.convert(1, Unit.KILOMETER, Unit.CELSIUS));
        assertThrows(IllegalArgumentException.class, () -> Converter.convert(1, Unit.GRAM, Unit.MILE));
    }
}
