package pl.mini.kv.json;

import java.util.List;

/**
 * TODO (stage 4): Jackson annotations @JsonTypeInfo(use = NAME, property = "type") and @JsonSubTypes with the
 * names "text", "num", "list": {"type":"text","value":"Ann"} &lt;-&gt; new Text("Ann").
 */
public sealed interface Value {

    record Text(String value) implements Value { }

    record Num(double value) implements Value { }

    record ListValue(List<Value> values) implements Value { }
}
