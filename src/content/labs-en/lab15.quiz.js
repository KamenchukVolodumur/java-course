export default {
  "Lab15": [
    {
      "question": "Why does new BigDecimal(0.1) give 0.1000000000000000055511151231257827021181583404541015625?",
      "options": [
        "It is a bug in BigDecimal",
        "The constructor receives an already inexact binary double value and stores it exactly; exact sums need new BigDecimal(\"0.1\") or BigDecimal.valueOf(0.1)",
        "BigDecimal always stores 55 digits",
        "Because of the Locale"
      ],
      "answer": 1,
      "explanation": "0.1 has no exact binary representation; BigDecimal(double) faithfully reproduces what the double stores."
    },
    {
      "question": "String part = \"ja\"; String c = part + \"va\"; Why is \"java\" == c false while \"java\" == (\"ja\" + \"va\") is true?",
      "options": [
        "Because of different encodings",
        "\"ja\" + \"va\" is a constant expression computed by the compiler and interned in the pool; part + \"va\" is computed at run time and creates a new object",
        "The + operator always creates a new object",
        "It depends on the JVM and is unpredictable"
      ],
      "answer": 1,
      "explanation": "Constant expressions made of literals and final variables are computed at compile time; strings are compared with equals, not ==."
    },
    {
      "question": "There are methods f(Integer), f(Object) and f(int...). What happens on the call f(null)?",
      "options": [
        "f(Object) is chosen",
        "f(Integer) is chosen",
        "A compile error: f(Integer) and f(int[]) are equally specific, the call is ambiguous",
        "A NullPointerException at run time"
      ],
      "answer": 2,
      "explanation": "null fits both Integer and int[]; neither is a subtype of the other, so the compiler cannot choose the most specific method."
    }
  ]
}
