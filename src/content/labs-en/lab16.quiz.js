export default {
  "Lab16": [
    {
      "question": "Why can Interval<T extends Comparable<T>> not be parameterized with LocalDate?",
      "options": [
        "LocalDate does not implement Comparable",
        "LocalDate implements Comparable<ChronoLocalDate>, not Comparable<LocalDate>; the bound Comparable<? super T> takes that into account",
        "Generics do not work with java.time classes",
        "LocalDate is final"
      ],
      "answer": 1,
      "explanation": "The contravariant bound Comparable<? super T> lets a type be compared through its ancestor — the classic PECS case for a \"consumer\" of T."
    },
    {
      "question": "Why a sealed Room hierarchy if one could simply use an abstract class?",
      "options": [
        "sealed speeds up method calls",
        "The set of subclasses is closed and known to the compiler: a switch over Room can be exhaustive without default, and no new subclasses appear outside the author's control",
        "sealed forbids abstract methods",
        "Otherwise instanceof cannot be used"
      ],
      "answer": 1,
      "explanation": "permits fixes the list of direct subclasses; each of them must be final, sealed or non-sealed."
    },
    {
      "question": "Room r = new Suite(...); both Room and Suite declare static String kind(). What does r.kind() return?",
      "options": [
        "Suite's version — as for any overridden method",
        "Room's version: static methods are not overridden but hidden, and the choice is made by the static type of the variable",
        "A compile error",
        "It depends on the JIT"
      ],
      "answer": 1,
      "explanation": "Dynamic dispatch applies only to instance methods; static methods and fields are bound by the declared type."
    }
  ]
}
