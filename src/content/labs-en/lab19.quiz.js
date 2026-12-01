export default {
  "Lab19": [
    {
      "question": "Why wrap a FileOutputStream in a BufferedOutputStream when writing one byte at a time?",
      "options": [
        "To enable compression",
        "Each unbuffered write(int) is a separate system call; the buffer accumulates bytes and writes them in blocks",
        "Binary data cannot be written without a buffer",
        "So that the file closes automatically"
      ],
      "answer": 1,
      "explanation": "The buffering decorator drastically reduces the number of calls into the OS."
    },
    {
      "question": "How do you protect against Zip Slip during extraction?",
      "options": [
        "Check that the entry name ends with .txt",
        "Normalize the path target.resolve(name).normalize() and check that it starts with the target directory",
        "Only extract archives created by Java",
        "Use ZipFile instead of ZipInputStream"
      ],
      "answer": 1,
      "explanation": "An entry named ../../x escapes the directory after resolve; the startsWith check after normalize detects it."
    },
    {
      "question": "Why is it better to take a file's size and modification time from BasicFileAttributes rather than calling Files.size and Files.getLastModifiedTime?",
      "options": [
        "Files.size does not work with large files",
        "The attributes are read with one system call and consistently with each other, while separate calls hit the file system several times",
        "BasicFileAttributes are accurate to nanoseconds",
        "It is the only way on Windows"
      ],
      "answer": 1,
      "explanation": "When walking thousands of files the difference is noticeable; besides, walkFileTree already passes the attributes to visitFile."
    }
  ]
}
