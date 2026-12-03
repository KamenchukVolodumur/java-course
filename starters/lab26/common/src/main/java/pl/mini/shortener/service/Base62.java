package pl.mini.shortener.service;

/** The alphabet 0-9A-Za-z: 0 -&gt; "0", 61 -&gt; "z", 62 -&gt; "10". */
public final class Base62 {
    private Base62() { }

    public static final String ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

    /** Writes n &gt;= 0 in base 62: 61 -&gt; "z", 62 -&gt; "10". */
    public static String encode(long n) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The reverse of encode: "10" -&gt; 62. An invalid character or an empty string -&gt; IllegalArgumentException. */
    public static long decode(String s) {
        throw new UnsupportedOperationException("TODO");
    }
}
