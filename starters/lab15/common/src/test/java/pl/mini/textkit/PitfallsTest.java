package pl.mini.textkit;

import org.junit.jupiter.api.Test;
import pl.mini.textkit.arrays.Point;
import pl.mini.textkit.arrays.Polygon;
import pl.mini.textkit.lang.Params;

import java.math.BigDecimal;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Language pitfalls: predict the result before you run it.
 * Uncomment each check and replace ??? with the expected value
 * (or assert??? with assertSame / assertNotSame, assertTrue / assertFalse).
 */
class PitfallsTest {

    // ===== STAGE 1 =====

    @Test
    void numbers() {
        // assertEquals(???, (byte) 200);
        // assertEquals(???, (int) 3.99e10);
        // assertEquals(???, (int) -0.9);
        // assertEquals(???, (char) 65);
        // assertEquals(???, (int) 'я');
        // assertEquals(???, Math.round(-2.5));
        // assertEquals(???, Math.round(2.5));
        // assertEquals(???, -7 / 2);
        // assertEquals(???, Math.floorDiv(-7, 2));
        // assertEquals(???, -7 % 3);
        // assertEquals(???, Math.floorMod(-7, 3));
        // assertEquals(???, 0.1 + 0.2 == 0.3);
        // assertEquals(???, 1.0 / 0);
        // assertEquals(???, 0.0 / 0);
        // assertEquals(???, Double.NaN == Double.NaN);
        // assertEquals(???, Double.compare(0.0, -0.0));
        // assertEquals(???, new BigDecimal("2.50").equals(new BigDecimal("2.5")));

        // Auto-unboxing of null:
        // assertThrows(NullPointerException.class, () -> {
        //     Integer n = null;
        //     int m = n;
        // });

        // assertNotEquals(new BigDecimal("0.1"), new BigDecimal(0.1));
    }

    // ===== STAGE 2 =====

    @Test
    void stringPool() {
        String a = "java";
        String b = "ja" + "va";
        String part = "ja";
        String c = part + "va";
        String d = new String("java");
        final String fpart = "ja";
        String e = fpart + "va";

        // For each pair: assertSame or assertNotSame
        // assert???(a, b);
        // assert???(a, c);
        // assert???(a, d);
        // assert???(a, c.intern());
        // assert???(a, e);
    }

    @Test
    void stringMethods() {
        // assertEquals(???, "1.2.3".split(".").length);
        // assertEquals(???, "a,b,,".split(",").length);
        // assertEquals(???, "a,b,,".split(",", -1).length);
        // assertEquals(???, "a.b".replace(".", "!"));
        // assertEquals(???, "a.b".replaceAll(".", "!"));
        // assertEquals(???, " x ".trim().length());
        // assertEquals(???, " x ".strip().length());
        // assertEquals(???, "apple".compareTo("banana") < 0);
        // assertEquals(???, "Ab".equalsIgnoreCase("aB"));
        // assertEquals(???, " ".isEmpty());
        // assertEquals(???, " ".isBlank());
    }

    // ===== STAGE 3 =====

    @Test
    void arrays() {
        // assertEquals(???, int[].class.getName());
        // assertEquals(???, String[].class.getName());

        int[] a = {1, 2, 3};
        int[] b = {1, 2, 3};
        // assert???(Arrays.equals(a, b));   // assertTrue or assertFalse
        // assert???(a.equals(b));

        Integer[] arr = {1, 2, 3};
        // assertThrows(UnsupportedOperationException.class, () -> Arrays.asList(arr).add(1));

        // assertEquals(???, Arrays.binarySearch(new int[]{1, 3, 5, 7}, 4));

        Polygon original = new Polygon(new Point(0, 0), new Point(1, 0), new Point(0, 1));
        Polygon copy = original.clone();
        copy.move(0, new Point(5, 5));
        // The original's vertex is unchanged:
        // assertEquals(???, original.vertex(0));
    }

    // ===== STAGE 4 =====

    @Test
    void passByValue() {
        int x = 1, y = 2;
        Params.swap(x, y);
        // assertEquals(???, x);
        // assertEquals(???, y);

        int[] arr = {1, 2};
        Params.swap(arr, 0, 1);
        // assertArrayEquals(???, arr);

        StringBuilder sb = new StringBuilder("abc");
        Params.reset(sb);
        // assertEquals(???, sb.toString());

        Params.clear(sb);
        // assertEquals(???, sb.toString());
    }

    /** Each overload returns its own name. */
    static class Overloads {
        static String f(int x) { return "int"; }
        static String f(long x) { return "long"; }
        static String f(Integer x) { return "Integer"; }
        static String f(Object x) { return "Object"; }
        static String f(int... xs) { return "int..."; }
    }

    @Test
    void overloading() {
        // assertEquals(???, Overloads.f(5));
        // assertEquals(???, Overloads.f(5L));
        // assertEquals(???, Overloads.f('a'));
        // assertEquals(???, Overloads.f((short) 1));
        // assertEquals(???, Overloads.f(Integer.valueOf(5)));
        // assertEquals(???, Overloads.f("s"));
        // assertEquals(???, Overloads.f());

        // Does not compile (why?) - leave it commented out:
        // Overloads.f(null);
    }

    /** Fields without initialisation. */
    static class Defaults {
        int i;
        boolean flag;
        char ch;
        double d;
        String s;
    }

    @Test
    void defaults() {
        Defaults defaults = new Defaults();
        // assertEquals(???, defaults.i);
        // assertEquals(???, defaults.flag);
        // assertEquals(???, defaults.ch);
        // assertEquals(???, defaults.d);
        // assertEquals(???, defaults.s);
    }
}
