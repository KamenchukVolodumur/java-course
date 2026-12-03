package pl.mini.textkit.numbers;

import java.math.BigDecimal;
import java.math.BigInteger;

import static java.lang.Math.*;

/** Stage 1: numbers, conversions and Unicode. */
public final class Numbers {
    private Numbers() { }

    /**
     * Returns {@code a + b}; if the sum does not fit in an int, returns Integer.MAX_VALUE
     * (or MIN_VALUE for negatives): saturatedAdd(MAX_VALUE, 1) -&gt; 2147483647.
     * Without addExact: compute in long.
     */
    public static int saturatedAdd(int a, int b) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns v as a byte if it is within -128..127; otherwise throws
     * ArithmeticException("out of byte range: 200") (the message holds v itself).
     */
    public static byte toByteExact(int v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the byte's value as an unsigned number 0..255: (byte) -1 -&gt; 255. */
    public static int unsignedByte(byte b) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the arithmetic mean: average(1, 2) -&gt; 1.5; no arguments -&gt; Double.NaN. The sum is computed in long. */
    public static double average(int... values) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns n!; if the result does not fit in a long (n &gt; 20), throws ArithmeticException. With multiplyExact. */
    public static long factorialExact(int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns n! of any size: factorial(25) -&gt; 15511210043330985984000000. */
    public static BigInteger factorial(int n) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Splits the bill total into people shares to the cent; the shares add up exactly to total,
     * the extra cents go to the first people: splitBill(100.00, 3) -&gt; [33.34, 33.33, 33.33].
     */
    public static BigDecimal[] splitBill(BigDecimal total, int people) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns the number in s (spaces at the edges are ignored): " 42 " -&gt; 42;
     * for null or an invalid string ("4x") returns def. Integer.parseInt(s.strip()).
     */
    public static int parseOrDefault(String s, int def) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the number written in binary: "1011" -&gt; 11. Integer.parseInt(s, 2). */
    public static int parseBinary(String bits) {
        throw new UnsupportedOperationException("TODO");
    }

    /** Returns the binary form of the number: 11 -&gt; "1011". Integer.toBinaryString. */
    public static String toBinary(int v) {
        throw new UnsupportedOperationException("TODO");
    }

    /** True if both hold the same value or both are null: sameValue(128, 128) -&gt; true. No == for Integer. */
    public static boolean sameValue(Integer a, Integer b) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns the number of letters in s (emoji, spaces and punctuation are not letters):
     * "Їжак 🦔!" -&gt; 4. Count code points: codePoints() + Character.isLetter.
     */
    public static int countLetters(String s) {
        throw new UnsupportedOperationException("TODO");
    }
}
