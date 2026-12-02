package pl.mini.textkit;

import pl.mini.textkit.arrays.ArrayTools;
import pl.mini.textkit.arrays.Point;
import pl.mini.textkit.arrays.Polygon;
import pl.mini.textkit.numbers.Numbers;
import pl.mini.textkit.text.Strings;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Arrays;
import java.util.Objects;
import java.util.function.Supplier;

/**
 * The checks from the task, ready to run. Finish a stage, uncomment its STAGE block and run main:
 * every line prints OK, FAIL (with the expected and the actual value) or TODO.
 */
public class TextKitChecks {

    public static void main(String[] args) {
        // ===== STAGE 1 =====
        // check("saturatedAdd(MAX_VALUE, 1)", () -> Numbers.saturatedAdd(Integer.MAX_VALUE, 1), 2147483647);
        // check("saturatedAdd(-2e9, -2e9)", () -> Numbers.saturatedAdd(-2_000_000_000, -2_000_000_000), -2147483648);
        // checkThrows("toByteExact(200)", ArithmeticException.class, () -> Numbers.toByteExact(200));
        // check("unsignedByte((byte) -1)", () -> Numbers.unsignedByte((byte) -1), 255);
        // check("average(1, 2)", () -> Numbers.average(1, 2), 1.5);
        // check("average()", () -> Numbers.average(), Double.NaN);
        // check("factorialExact(20)", () -> Numbers.factorialExact(20), 2432902008176640000L);
        // checkThrows("factorialExact(21)", ArithmeticException.class, () -> Numbers.factorialExact(21));
        // check("factorial(25)", () -> Numbers.factorial(25), new BigInteger("15511210043330985984000000"));
        // check("splitBill(100.00, 3)", () -> Numbers.splitBill(new BigDecimal("100.00"), 3), "[33.34, 33.33, 33.33]");
        // check("parseOrDefault(\" 42 \", 0)", () -> Numbers.parseOrDefault(" 42 ", 0), 42);
        // check("parseOrDefault(\"4x\", -1)", () -> Numbers.parseOrDefault("4x", -1), -1);
        // check("parseOrDefault(null, 7)", () -> Numbers.parseOrDefault(null, 7), 7);
        // check("parseBinary(\"1011\")", () -> Numbers.parseBinary("1011"), 11);
        // check("toBinary(11)", () -> Numbers.toBinary(11), "1011");
        // check("sameValue(128, 128)", () -> Numbers.sameValue(128, 128), true);
        // check("sameValue(null, null)", () -> Numbers.sameValue(null, null), true);
        // check("countLetters(\"Їжак 🦔!\")", () -> Numbers.countLetters("Їжак 🦔!"), 4);

        // ===== STAGE 2 =====
        // check("isPalindrome(\"А роза упала на лапу Азора\")", () -> Strings.isPalindrome("А роза упала на лапу Азора"), true);
        // check("capitalizeWords(\"  hello   wORLD of java \")", () -> Strings.capitalizeWords("  hello   wORLD of java "), "Hello World Of Java");
        // check("compress(\"aaabccdddd\")", () -> Strings.compress("aaabccdddd"), "a3bc2d4");
        // checkThrows("compress(\"a1\")", IllegalArgumentException.class, () -> Strings.compress("a1"));
        // check("decompress(\"a3bc2d4\")", () -> Strings.decompress("a3bc2d4"), "aaabccdddd");
        // check("decompress(\"x12\")", () -> Strings.decompress("x12"), "x".repeat(12));
        // check("caesar(\"Hello, World!\", 3)", () -> Strings.caesar("Hello, World!", 3), "Khoor, Zruog!");
        // check("caesar(\"Hello, World!\", 29)", () -> Strings.caesar("Hello, World!", 29), "Khoor, Zruog!");
        // check("caesar(caesar(s, 3), -3)", () -> Strings.caesar(Strings.caesar("Hello, World!", 3), -3), "Hello, World!");
        // check("countOccurrences(\"aaaa\", \"aa\")", () -> Strings.countOccurrences("aaaa", "aa"), 3);
        // check("table(...)", () -> Strings.table(new String[]{"Name", "Qty"}, new String[][]{{"Milk", "2"}, {"Bread", "10"}}).stripTrailing(), """
        //         Name  | Qty
        //         ------+----
        //         Milk  | 2
        //         Bread | 10""");
        // check("receipt(...)", () -> Strings.receipt("Ann", new String[]{"Milk", "Bread"}, new double[]{3.5, 12}).stripTrailing(), """
        //         === RECEIPT ===
        //         Customer: Ann
        //         Milk         3.50
        //         Bread       12.00
        //         Total:      15.50""");

        // ===== STAGE 3 =====
        // check("pascal(5)", () -> ArrayTools.pascal(5), "[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]");
        // check("rotateRight({{1,2,3},{4,5,6}})", () -> ArrayTools.rotateRight(new int[][]{{1, 2, 3}, {4, 5, 6}}), "[[4, 1], [5, 2], [6, 3]]");
        // checkThrows("rotateRight(jagged)", IllegalArgumentException.class, () -> ArrayTools.rotateRight(new int[][]{{1, 2}, {3}}));
        // check("topK({5,1,9,3,7}, 3)", () -> ArrayTools.topK(new int[]{5, 1, 9, 3, 7}, 3), "[9, 7, 5]");
        // check("insertionPoint({1,3,5,7}, 4)", () -> ArrayTools.insertionPoint(new int[]{1, 3, 5, 7}, 4), 2);
        // check("insertionPoint({1,3,5,7}, 5)", () -> ArrayTools.insertionPoint(new int[]{1, 3, 5, 7}, 5), 2);
        // check("insertionPoint({1,3,5,7}, 9)", () -> ArrayTools.insertionPoint(new int[]{1, 3, 5, 7}, 9), 4);
        // check("max(4, 9, 2)", () -> ArrayTools.max(4, 9, 2), 9);
        // checkThrows("fillAll(new String[2], 42)", ArrayStoreException.class, () -> ArrayTools.fillAll(new String[2], 42));
        // check("new Point(1, 2).toString()", () -> new Point(1, 2).toString(), "(1, 2)");
        // check("Point equals", () -> new Point(1, 2).equals(new Point(1, 2)), true);
        // check("Point hashCode", () -> new Point(1, 2).hashCode() == new Point(1, 2).hashCode(), true);
        // check("clone() copies the array", () -> {
        //     Polygon original = new Polygon(new Point(0, 0), new Point(1, 0), new Point(0, 1));
        //     original.clone().move(0, new Point(5, 5));
        //     return original.vertex(0);
        // }, new Point(0, 0));
    }

    // ---------- helpers: given, do not change ----------

    /** Compares by equals (arrays by content); an expected String also matches the printed form of an array. */
    static void check(String what, Supplier<?> actual, Object expected) {
        try {
            Object value = actual.get();
            boolean ok = Objects.deepEquals(value, expected)
                    || (expected instanceof String s && value != null && value.getClass().isArray() && show(value).equals(s));
            report(ok, what, show(expected), show(value));
        } catch (UnsupportedOperationException e) {
            if (!"TODO".equals(e.getMessage())) throw e;
            System.out.println("TODO " + what);
        } catch (RuntimeException e) {
            report(false, what, show(expected), e.toString());
        }
    }

    static void checkThrows(String what, Class<? extends Throwable> type, Runnable code) {
        try {
            code.run();
            report(false, what, type.getSimpleName(), "no exception");
        } catch (UnsupportedOperationException e) {
            if (!"TODO".equals(e.getMessage())) throw e;
            System.out.println("TODO " + what);
        } catch (RuntimeException e) {
            report(type.isInstance(e), what, type.getSimpleName(), e.toString());
        }
    }

    private static void report(boolean ok, String what, String expected, String actual) {
        if (ok) System.out.println("OK   " + what);
        else System.out.println("FAIL " + what + "\n     expected: " + expected + "\n     actual:   " + actual);
    }

    private static String show(Object o) {
        String s = Arrays.deepToString(new Object[]{o});
        return s.substring(1, s.length() - 1);
    }
}
