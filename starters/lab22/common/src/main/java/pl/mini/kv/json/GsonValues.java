package pl.mini.kv.json;

/** The same JSON as with Jackson, through Gson (a TypeAdapter or RuntimeTypeAdapterFactory). */
public final class GsonValues {
    private GsonValues() { }

    public static String toJson(Value value) {
        throw new UnsupportedOperationException("TODO");
    }

    public static Value fromJson(String json) {
        throw new UnsupportedOperationException("TODO");
    }
}
