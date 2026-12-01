export default {
  "Lab25": [
    {
      "question": "Why can't an annotation processor add a method to an existing class with standard means?",
      "options": [
        "It can, through Filer.modify",
        "The javax.annotation.processing API only allows reading the program model and creating new files; modifying the AST (as Lombok does) relies on internal compiler APIs",
        "Because of the module system",
        "Because annotations have RetentionPolicy.SOURCE"
      ],
      "answer": 1,
      "explanation": "That is why clean processors generate separate classes — FlightBuilder, Dagger factories, MapStruct implementations."
    },
    {
      "question": "What is the generational hypothesis in garbage collection based on?",
      "options": [
        "Old objects become garbage more often",
        "Most objects die young, so cheap frequent collection of the young generation frees most of the memory",
        "Objects of the same size live equally long",
        "All objects live until the program ends"
      ],
      "answer": 1,
      "explanation": "That is why the heap is split into Young (Eden + Survivor) and Old, and the young generation is collected often and quickly."
    },
    {
      "question": "Which reference does the GC clear only when memory is really running out?",
      "options": [
        "WeakReference",
        "SoftReference",
        "PhantomReference",
        "A regular (strong) reference"
      ],
      "answer": 1,
      "explanation": "Weak references are cleared at the very next collection, soft ones under memory pressure, and phantom ones only notify about collection."
    }
  ]
}
