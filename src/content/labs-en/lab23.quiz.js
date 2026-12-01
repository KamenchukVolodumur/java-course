export default {
  "Lab23": [
    {
      "question": "A segment was allocated in Arena.ofConfined() and the arena was closed. What happens on an attempt to read the segment?",
      "options": [
        "A random value from already freed memory is returned",
        "IllegalStateException: FFM checks the segment's lifetime and prevents use-after-free",
        "The JVM crashes",
        "The segment is automatically reallocated"
      ],
      "answer": 1,
      "explanation": "Lifetime, bounds and thread-confinement checks are the main difference between FFM and Unsafe or \"raw\" pointers."
    },
    {
      "question": "Why does the Image struct layout need an explicit paddingLayout(7) before the pointer field?",
      "options": [
        "To save memory",
        "To reproduce the alignment the C compiler adds: the pointer must start at an offset divisible by 8, otherwise the layout will not match C",
        "To make the data field optional",
        "Only Windows requires it"
      ],
      "answer": 1,
      "explanation": "FFM does not add alignment automatically and checks it; the layout must match the C struct byte for byte."
    },
    {
      "question": "What is an upcall in the FFM API?",
      "options": [
        "Calling a Java method from another thread",
        "A native function pointer that leads into Java code; it is passed to C as a callback (for example, a comparator for qsort)",
        "Raising a thread's priority",
        "Calling a C function from Java"
      ],
      "answer": 1,
      "explanation": "A downcall goes from Java to C, an upcall from C to Java; an upcall stub lives as long as its arena."
    }
  ]
}
