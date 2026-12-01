export default {
  "Lab13": [
    {
      "question": "What does the JVM execute when you run java -cp out Hello?",
      "options": [
        "The source code of Hello.java",
        "The bytecode from Hello.class: it interprets it first and the JIT compiles \"hot\" methods into machine code",
        "Machine code produced by javac",
        "A script that javac generated for the current OS"
      ],
      "answer": 1,
      "explanation": "javac produces platform-independent bytecode; the JVM interprets it and gradually compiles frequently executed code with the C1/C2 compilers."
    },
    {
      "question": "Why must Bench print the result of the computation?",
      "options": [
        "Otherwise the program does not compile",
        "Otherwise the JIT may consider the computation useless and remove it, and we would measure an empty loop",
        "To warm up System.out",
        "-XX:+PrintCompilation requires it"
      ],
      "answer": 1,
      "explanation": "The optimizer is allowed to remove code with no observable effects (dead code elimination)."
    },
    {
      "question": "A program is run as java Prog < in.txt | sort. Where do the lines printed with System.err go?",
      "options": [
        "Into sort together with stdout",
        "Into the in.txt file",
        "To the terminal screen: the pipe redirects only stdout",
        "Nowhere: stderr is disabled when redirecting"
      ],
      "answer": 2,
      "explanation": "stdout and stderr are separate streams; | connects only stdout to the stdin of the next program."
    }
  ]
}
