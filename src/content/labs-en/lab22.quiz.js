export default {
  "Lab22": [
    {
      "question": "The parent reads only the child process's stdout, while the child writes a lot of data to stderr. What happens?",
      "options": [
        "The stderr data is lost, but everything works",
        "The stderr pipe buffer fills up, the child blocks on writing and the parent on reading stdout: a deadlock",
        "The JVM automatically redirects stderr to a file",
        "The child receives SIGPIPE and exits"
      ],
      "answer": 1,
      "explanation": "Pipes have a bounded buffer; both streams must be read concurrently or redirected."
    },
    {
      "question": "Why does a TCP protocol need framing (a length before each message)?",
      "options": [
        "TCP requires a length header",
        "TCP transmits a continuous stream of bytes without message boundaries: one read may return part of a frame or several frames",
        "To encrypt the data",
        "TCP_NODELAY does not work without it"
      ],
      "answer": 1,
      "explanation": "Message boundaries are restored by the application protocol — with a length, a delimiter or a fixed size."
    },
    {
      "question": "What happens if the DatagramPacket buffer is smaller than the received datagram?",
      "options": [
        "The datagram arrives in parts over several receive calls",
        "The extra bytes are silently discarded: UDP has no stream, a datagram is received whole or truncated",
        "A BufferOverflowException is thrown",
        "The sender repeats the datagram"
      ],
      "answer": 1,
      "explanation": "UDP preserves message boundaries but does not split messages for the receiver; size the buffer generously (up to 65,507 bytes)."
    }
  ]
}
