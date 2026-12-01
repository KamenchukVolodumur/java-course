export default {
  "Lab21": [
    {
      "question": "Why should blocking provider calls not run in ForkJoinPool.commonPool() via supplyAsync without an executor?",
      "options": [
        "commonPool does not support CompletableFuture",
        "commonPool has few threads (≈ the number of cores) and is shared by the whole application; blocking tasks exhaust it and slow down other computations",
        "Exceptions cannot be thrown in commonPool",
        "commonPool creates daemon threads that cannot be interrupted"
      ],
      "answer": 1,
      "explanation": "For I/O pass your own executor (or use virtual threads)."
    },
    {
      "question": "The function rate(...) returns CompletableFuture<BigDecimal>. What does cf.thenApply(o -> rate(o.currency())) give?",
      "options": [
        "CompletableFuture<BigDecimal>",
        "CompletableFuture<CompletableFuture<BigDecimal>> — a nested future; \"flattening\" requires thenCompose",
        "A compile error",
        "BigDecimal"
      ],
      "answer": 1,
      "explanation": "thenCompose is the flatMap of CompletableFuture."
    },
    {
      "question": "How do you limit the number of concurrent requests to a provider when tasks run on virtual threads?",
      "options": [
        "Create a pool of 50 virtual threads",
        "With a semaphore: Semaphore(50).acquire() before the request and release() in finally — virtual threads are cheap, so you limit the resource, not the threads",
        "Thread.setPriority",
        "You can't, virtual threads cannot be limited"
      ],
      "answer": 1,
      "explanation": "Virtual threads are not pooled; limiting concurrency is a semaphore's job."
    }
  ]
}
