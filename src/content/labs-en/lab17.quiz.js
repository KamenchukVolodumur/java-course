export default {
  "Lab17": [
    {
      "question": "Why can a switch over the sealed interface Expr do without default?",
      "options": [
        "default is forbidden in switch expressions",
        "The compiler knows the complete list of permitted subtypes and checks that all are covered; adding a new subtype breaks compilation of every incomplete switch",
        "Records cannot have default",
        "Because of pattern matching all branches are executed"
      ],
      "answer": 1,
      "explanation": "Exhaustiveness is the main benefit of sealed hierarchies: the compiler itself finds the places that need updating."
    },
    {
      "question": "The try body throws an IOException and the resource's close() throws too. What does the catch of a try-with-resources receive?",
      "options": [
        "The exception from close(), and the primary one is lost",
        "The primary exception from the try body, with the close() exception attached to it as suppressed",
        "Both, as two separate catches",
        "Nothing: exceptions from close() are ignored"
      ],
      "answer": 1,
      "explanation": "try-with-resources calls addSuppressed, so the root cause is not lost — unlike a manual close() in finally."
    },
    {
      "question": "Which use of Optional is considered an anti-pattern?",
      "options": [
        "Returning Optional<Double> from a lookup method",
        "env.lookup(n).orElseThrow(...)",
        "A class field or method parameter of type Optional, and calling get() without a check",
        "map and filter over an Optional"
      ],
      "answer": 2,
      "explanation": "Optional is meant as a return type for \"there may be no value\"; in fields and parameters it only complicates the code."
    }
  ]
}
