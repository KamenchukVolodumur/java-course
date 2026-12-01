export default {
  "Lab20": [
    {
      "question": "An annotation is declared without @Retention. Will field.getAnnotation(...) see it at run time?",
      "options": [
        "Yes, RUNTIME is the default",
        "No: the default is CLASS — the annotation is in the class file but not available through reflection",
        "No, the compiler removes it (SOURCE)",
        "Yes, but only for public fields"
      ],
      "answer": 1,
      "explanation": "Reflection requires an explicit @Retention(RetentionPolicy.RUNTIME)."
    },
    {
      "question": "Why does class UserRepository extends Repository<User, Long> let you find User and Long through reflection even though generics are erased?",
      "options": [
        "Erasure does not apply to classes from the java package",
        "The parameterized superclass type is recorded in the class file's signature; getGenericSuperclass() returns a ParameterizedType with the actual arguments",
        "The JVM keeps the types of all objects",
        "It is only possible in debug mode"
      ],
      "answer": 1,
      "explanation": "The types of instances are erased (new ArrayList<String>()), while declaration signatures (superclasses, fields, methods) are kept in the Signature attribute."
    },
    {
      "question": "The same class is loaded by two different class loaders. What does c1 == c2 return?",
      "options": [
        "true — the same fully qualified name",
        "false: a class is identified by the pair \"name + loader\", and casting between them gives a ClassCastException",
        "It depends on the loading order",
        "The second load throws a LinkageError"
      ],
      "answer": 1,
      "explanation": "Different loaders create different types even from identical bytes."
    }
  ]
}
