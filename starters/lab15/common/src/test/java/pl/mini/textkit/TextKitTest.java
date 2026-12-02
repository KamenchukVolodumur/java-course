package pl.mini.textkit;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import pl.mini.textkit.arrays.ArrayTools;
import pl.mini.textkit.arrays.Point;
import pl.mini.textkit.arrays.Polygon;
import pl.mini.textkit.lang.Describer;
import pl.mini.textkit.lang.Params;
import pl.mini.textkit.numbers.Numbers;
import pl.mini.textkit.text.Strings;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

/** The examples from the "Check" tables of the task. */
class TextKitTest {

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void saturatedAddSticksToTheBounds() {
        assertEquals(Integer.MAX_VALUE, Numbers.saturatedAdd(Integer.MAX_VALUE, 1));
        assertEquals(Integer.MIN_VALUE, Numbers.saturatedAdd(-2_000_000_000, -2_000_000_000));
        assertEquals(5, Numbers.saturatedAdd(2, 3));
    }

    @Test
    @Tag("stage1")
    void byteConversions() {
        assertEquals((byte) -128, Numbers.toByteExact(-128));
        ArithmeticException e = assertThrows(ArithmeticException.class, () -> Numbers.toByteExact(200));
        assertEquals("out of byte range: 200", e.getMessage());
        assertEquals(255, Numbers.unsignedByte((byte) -1));
        assertEquals(0, Numbers.unsignedByte((byte) 0));
    }

    @Test
    @Tag("stage1")
    void averageOfNothingIsNaN() {
        assertEquals(1.5, Numbers.average(1, 2));
        assertTrue(Double.isNaN(Numbers.average()));
        assertEquals(Integer.MAX_VALUE, Numbers.average(Integer.MAX_VALUE, Integer.MAX_VALUE));
    }

    @Test
    @Tag("stage1")
    void factorials() {
        assertEquals(2432902008176640000L, Numbers.factorialExact(20));
        assertThrows(ArithmeticException.class, () -> Numbers.factorialExact(21));
        assertEquals(new BigInteger("15511210043330985984000000"), Numbers.factorial(25));
        assertEquals(BigInteger.ONE, Numbers.factorial(0));
    }

    @Test
    @Tag("stage1")
    void splitBillKeepsEveryCent() {
        assertEquals("[33.34, 33.33, 33.33]", Arrays.toString(Numbers.splitBill(new BigDecimal("100.00"), 3)));
        assertEquals("[0.34, 0.33, 0.33]", Arrays.toString(Numbers.splitBill(new BigDecimal("1"), 3)));
        BigDecimal sum = Arrays.stream(Numbers.splitBill(new BigDecimal("10.01"), 4)).reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(0, sum.compareTo(new BigDecimal("10.01")));
    }

    @Test
    @Tag("stage1")
    void parsing() {
        assertEquals(42, Numbers.parseOrDefault(" 42 ", 0));
        assertEquals(-1, Numbers.parseOrDefault("4x", -1));
        assertEquals(7, Numbers.parseOrDefault(null, 7));
        assertEquals(11, Numbers.parseBinary("1011"));
        assertEquals("1011", Numbers.toBinary(11));
    }

    @Test
    @Tag("stage1")
    void sameValueIsNullSafe() {
        assertTrue(Numbers.sameValue(128, 128));
        assertTrue(Numbers.sameValue(null, null));
        assertFalse(Numbers.sameValue(null, 1));
        assertFalse(Numbers.sameValue(1, 2));
    }

    @Test
    @Tag("stage1")
    void lettersAreCountedByCodePoints() {
        assertEquals(4, Numbers.countLetters("Їжак 🦔!"));
        assertEquals(2, Numbers.countLetters("𝔸b1"));
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void palindromes() {
        assertTrue(Strings.isPalindrome("А роза упала на лапу Азора"));
        assertTrue(Strings.isPalindrome("Was it a car or a cat I saw?"));
        assertFalse(Strings.isPalindrome("Java"));
    }

    @Test
    @Tag("stage2")
    void capitalizeWords() {
        assertEquals("Hello World Of Java", Strings.capitalizeWords("  hello   wORLD of java "));
    }

    @Test
    @Tag("stage2")
    void runLengthEncoding() {
        assertEquals("a3bc2d4", Strings.compress("aaabccdddd"));
        assertEquals("aaabccdddd", Strings.decompress("a3bc2d4"));
        assertEquals("x".repeat(12), Strings.decompress("x12"));
        assertEquals("y12", Strings.compress("y".repeat(12)));
        assertEquals("", Strings.compress(""));
        assertThrows(IllegalArgumentException.class, () -> Strings.compress("a1"));
    }

    @Test
    @Tag("stage2")
    void caesar() {
        assertEquals("Khoor, Zruog!", Strings.caesar("Hello, World!", 3));
        assertEquals("Khoor, Zruog!", Strings.caesar("Hello, World!", 29));
        assertEquals("Hello, World!", Strings.caesar("Khoor, Zruog!", -3));
        assertEquals("Zab Їжак", Strings.caesar("Abc Їжак", -27));
    }

    @Test
    @Tag("stage2")
    void overlappingOccurrences() {
        assertEquals(3, Strings.countOccurrences("aaaa", "aa"));
        assertEquals(0, Strings.countOccurrences("java", "kotlin"));
    }

    @Test
    @Tag("stage2")
    void escapeJson() {
        assertEquals("a\\\"b\\\\c\\nd\\te", Strings.escapeJson("a\"b\\c\nd\te"));
    }

    @Test
    @Tag("stage2")
    void table() {
        String expected = """
                Name  | Qty
                ------+----
                Milk  | 2
                Bread | 10""";
        String actual = Strings.table(new String[]{"Name", "Qty"}, new String[][]{{"Milk", "2"}, {"Bread", "10"}});
        assertEquals(expected, actual.stripTrailing().replace("\r\n", "\n"));
        actual.lines().forEach(l -> assertEquals(l.stripTrailing(), l, "trailing spaces"));
    }

    @Test
    @Tag("stage2")
    void receipt() {
        String expected = """
                === RECEIPT ===
                Customer: Ann
                Milk         3.50
                Bread       12.00
                Total:      15.50""";
        String actual = Strings.receipt("Ann", new String[]{"Milk", "Bread"}, new double[]{3.5, 12});
        assertEquals(expected, actual.stripTrailing().replace("\r\n", "\n"));
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void pascal() {
        assertEquals("[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]", Arrays.deepToString(ArrayTools.pascal(5)));
    }

    @Test
    @Tag("stage3")
    void rotateRight() {
        assertEquals("[[4, 1], [5, 2], [6, 3]]", Arrays.deepToString(ArrayTools.rotateRight(new int[][]{{1, 2, 3}, {4, 5, 6}})));
        assertThrows(IllegalArgumentException.class, () -> ArrayTools.rotateRight(new int[][]{{1, 2}, {3}}));
        assertThrows(IllegalArgumentException.class, () -> ArrayTools.rotateRight(new int[0][]));
    }

    @Test
    @Tag("stage3")
    void topKDoesNotModifyTheInput() {
        int[] a = {5, 1, 9, 3, 7};
        assertArrayEquals(new int[]{9, 7, 5}, ArrayTools.topK(a, 3));
        assertArrayEquals(new int[]{5, 1, 9, 3, 7}, a);
    }

    @Test
    @Tag("stage3")
    void searchAndMax() {
        assertTrue(ArrayTools.containsSorted(new int[]{1, 3, 5, 7}, 5));
        assertFalse(ArrayTools.containsSorted(new int[]{1, 3, 5, 7}, 4));
        assertEquals(2, ArrayTools.insertionPoint(new int[]{1, 3, 5, 7}, 4));
        assertEquals(2, ArrayTools.insertionPoint(new int[]{1, 3, 5, 7}, 5));
        assertEquals(4, ArrayTools.insertionPoint(new int[]{1, 3, 5, 7}, 9));
        assertEquals(5, ArrayTools.max(5));
        assertEquals(7, ArrayTools.max(1, 7, 3));
    }

    @Test
    @Tag("stage3")
    void fillAllAndArrayCovariance() {
        Object[] filled = new Object[3];
        ArrayTools.fillAll(filled, "x");
        assertArrayEquals(new Object[]{"x", "x", "x"}, filled);
        assertThrows(ArrayStoreException.class, () -> ArrayTools.fillAll(new String[2], 42));
    }

    @Test
    @Tag("stage3")
    void pointIsAValue() {
        Point p = new Point(1, 2);
        assertEquals("(1, 2)", p.toString());
        assertEquals(new Point(1, 2), p);
        assertEquals(new Point(1, 2).hashCode(), p.hashCode());
        assertNotEquals(new Point(2, 1), p);
        assertNotEquals(p, null);
    }

    @Test
    @Tag("stage3")
    void cloneCopiesTheArray() throws Exception {
        Polygon original = new Polygon(new Point(0, 0), new Point(1, 0), new Point(0, 1));
        Polygon copy = original.clone();
        copy.move(0, new Point(5, 5));
        assertEquals(new Point(0, 0), original.vertex(0));
        assertEquals(new Point(5, 5), copy.vertex(0));
        assertEquals(3, copy.size());
        assertEquals(Polygon.class, Polygon.class.getMethod("clone").getReturnType(), "covariant return type");
        assertEquals(0, Polygon.class.getMethod("clone").getExceptionTypes().length, "no checked exception");
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void describe() {
        assertEquals("null", Describer.describe(null));
        assertEquals("negative int -5", Describer.describe(-5));
        assertEquals("int 7", Describer.describe(7));
        assertEquals("blank string", Describer.describe("   "));
        assertEquals("blank string", Describer.describe(""));
        assertEquals("string of length 5", Describer.describe("hello"));
        assertEquals("int array of 3", Describer.describe(new int[3]));
        assertEquals("point (1, 2)", Describer.describe(new Point(1, 2)));
        assertTrue(Describer.describe(2.5).startsWith("other: "));
    }

    @Test
    @Tag("stage4")
    void daysIn() {
        assertEquals(29, Describer.daysIn("FEB", 2024));
        assertEquals(28, Describer.daysIn("feb", 2023));
        assertEquals(28, Describer.daysIn("Feb", 1900));
        assertEquals(29, Describer.daysIn("FEB", 2000));
        assertEquals(30, Describer.daysIn("apr", 2025));
        assertEquals(31, Describer.daysIn("JAN", 2025));
        assertThrows(IllegalArgumentException.class, () -> Describer.daysIn("XYZ", 2025));
    }

    @Test
    @Tag("stage4")
    void perksFallThrough() {
        assertEquals("gold silver bronze", Describer.perks(3));
        assertEquals("silver bronze", Describer.perks(2));
        assertEquals("bronze", Describer.perks(1));
        assertThrows(RuntimeException.class, () -> Describer.perks(0));
    }

    @Test
    @Tag("stage4")
    void labels() {
        int[][] m = {{1, 2}, {3, -4}, {5, 6}};
        assertEquals(new Describer.Cell(1, 1), Describer.find(m, -4));
        assertNull(Describer.find(m, 42));
        assertEquals(2, Describer.rowsWithoutNegatives(m));
    }

    @Test
    @Tag("stage4")
    void parameters() {
        assertEquals(new Params.MinMax(-2, 9), Params.minMax(3, 9, -2));
        assertEquals(new Params.MinMax(4, 4), Params.minMax(4));
        int[] arr = {1, 2, 3};
        Params.swap(arr, 0, 2);
        assertArrayEquals(new int[]{3, 2, 1}, arr);
        StringBuilder sb = new StringBuilder("abc");
        Params.reset(sb);
        assertEquals("abc", sb.toString(), "reset cannot change the caller's reference");
        Params.clear(sb);
        assertEquals("", sb.toString());
        assertEquals(Params.greet("Ann", "Hello"), Params.greet("Ann"));
    }
}
