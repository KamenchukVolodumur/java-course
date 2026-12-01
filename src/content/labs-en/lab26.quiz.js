export default {
  "Lab26": [
    {
      "question": "Why is CachingLinkReader implemented as a decorator rather than an if (cacheEnabled) inside LinkService?",
      "options": [
        "Decorators are faster",
        "Caching is added without changing LinkService or the repository (OCP): the same LinkReader interface, and the wrapper can be turned on, off or combined with others",
        "Mockito cannot mock an if",
        "JDBC requires it"
      ],
      "answer": 1,
      "explanation": "A Decorator extends behavior through composition, touching neither the client nor the wrapped object."
    },
    {
      "question": "What happens to the MDC if RequestIdFilter does not clear it in finally while requests are served by a thread pool?",
      "options": [
        "Nothing, the MDC is cleared automatically after the response",
        "The next request on the same thread inherits someone else's requestId, and the logs of different requests get mixed up",
        "Logback throws an exception",
        "The MDC only works on the main thread"
      ],
      "answer": 1,
      "explanation": "The MDC lives in a ThreadLocal; pool threads are reused, so the context must be removed explicitly."
    },
    {
      "question": "Why copy pom.xml and download the dependencies as a separate step before COPY src in a Dockerfile?",
      "options": [
        "It makes the image smaller",
        "The dependency layer is cached and rebuilt only when pom.xml changes; code changes do not force all libraries to be downloaded again",
        "Maven does not work otherwise",
        "To avoid permission problems"
      ],
      "answer": 1,
      "explanation": "Docker caches layers by the contents of their input files: what changes less often goes earlier in the Dockerfile."
    }
  ]
}
