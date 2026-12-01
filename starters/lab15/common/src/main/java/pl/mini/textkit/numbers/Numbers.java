package pl.mini.textkit.numbers;

import java.math.BigDecimal;
import java.math.BigInteger;

import static java.lang.Math.*;

/** Stage 1: numbers, conversions and Unicode. */
public final class Numbers {
    private Numbers() { }

    /** A sum that "sticks" to Integer.MAX_VALUE / MIN_VALUE on overflow. Without addExact. */
    public static int saturatedAdd(int a, int b) {
        throw new UnsupportedOperationException("TODO");
    }

    /** ArithmeticException("out of byte range: 200") if v does not fit in a byte. */
    public static byte toByteExact(int v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The byte's value as unsigned: 0..255. */
    public static int unsignedByte(byte b) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The average; Double.NaN for no values. The sum is computed in long. */
    public static double average(int... values) {
        throw new UnsupportedOperationException("TODO");
    }

    /** n! with multiplyExact; ArithmeticException on overflow. */
    public static long factorialExact(int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** n! without size limits. */
    public static BigInteger factorial(int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Shares rounded to cents; their sum is exactly total, the extra cents go to the first participants. */
    public static BigDecimal[] splitBill(BigDecimal total, int people) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Integer.parseInt(s.strip()); def for null or an invalid string. */
    public static int parseOrDefault(String s, int def) {
        throw new UnsupportedOperationException("TODO");
    }

    public static int parseBinary(String bits) {
        throw new UnsupportedOperationException("TODO");
    }

    public static String toBinary(int v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Null-safe value comparison: both null -> true. */
    public static boolean sameValue(Integer a, Integer b) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The number of letter code points (codePoints() + Character.isLetter). */
    public static int countLetters(String s) {
        throw new UnsupportedOperationException("TODO");
    }
}
