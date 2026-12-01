export default {
  "Lab24": [
    {
      "question": "Why does volatile int count; count++ from several threads still lose updates?",
      "options": [
        "volatile disables the CPU cache",
        "volatile guarantees visibility and ordering, but count++ is three actions (read, add, write) between which another thread can interfere",
        "volatile only works for boolean",
        "The JIT ignores volatile for int"
      ],
      "answer": 1,
      "explanation": "An atomic read-modify-write needs synchronized, AtomicXxx, LongAdder or a VarHandle."
    },
    {
      "question": "What is the simplest way to eliminate a deadlock when transferring between two gates, each with its own lock?",
      "options": [
        "Add Thread.sleep between acquiring the locks",
        "Always acquire the locks in one global order (for example, by id), regardless of the transfer direction",
        "Make the methods static",
        "Use volatile fields"
      ],
      "answer": 1,
      "explanation": "A deadlock requires a cycle of waiting; a single acquisition order makes it impossible."
    },
    {
      "question": "Why is wait() called in a loop while (condition) wait(); and not in an if?",
      "options": [
        "It is shorter",
        "A thread may wake up spuriously or after another thread has already changed the state; the condition must be checked again",
        "if does not compile together with wait",
        "while releases the monitor and if does not"
      ],
      "answer": 1,
      "explanation": "Spurious wakeups and notifyAll with several waiters make re-checking mandatory."
    }
  ]
}
