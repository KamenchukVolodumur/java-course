export default {
  "Lab14": [
    {
      "question": "Two different files with identical contents are committed to one repository. How many blob objects does Git store?",
      "options": [
        "Two — one per file",
        "One: a blob's identifier is the hash of its contents, and file names are stored in the tree",
        "Zero: Git stores only differences",
        "It depends on the file size"
      ],
      "answer": 1,
      "explanation": "Git is a content-addressable store: identical contents give an identical hash, so both tree entries point to the same blob."
    },
    {
      "question": "How does git reset --mixed HEAD~1 differ from --soft?",
      "options": [
        "It does not",
        "--mixed additionally resets the index to the target commit, but leaves the working tree alone",
        "--mixed deletes changes from the working tree",
        "--mixed creates a new commit"
      ],
      "answer": 1,
      "explanation": "--soft moves only the branch, --mixed the branch and the index, --hard the branch, the index and the working tree."
    },
    {
      "question": "Module A depends directly on lib:2.0 and transitively (through B) on lib:3.0. Which version does Maven pick?",
      "options": [
        "3.0 — the newest",
        "2.0 — the one declared closest to the module in the dependency tree",
        "Both",
        "The build fails with a conflict error"
      ],
      "answer": 1,
      "explanation": "Maven uses the nearest wins rule; Gradle would pick the highest version by default."
    }
  ]
}
