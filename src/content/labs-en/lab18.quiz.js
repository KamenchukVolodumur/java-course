export default {
  "Lab18": [
    {
      "question": "While iterating an ArrayList with for-each, list.remove(x) is called. What happens?",
      "options": [
        "The element is removed and the iteration continues correctly",
        "The iterator notices the modCount change and throws ConcurrentModificationException on the next next()",
        "A compile error",
        "The whole list is removed"
      ],
      "answer": 1,
      "explanation": "The iterators of standard collections are fail-fast; to remove during iteration use Iterator.remove() or removeIf."
    },
    {
      "question": "A HashMap key was modified after insertion so that its hashCode changed. What does map.get(key) return?",
      "options": [
        "The value — HashMap recomputes hashes automatically",
        "Most likely null: the entry sits in the bucket for the old hash while the lookup goes to the new one",
        "ConcurrentModificationException",
        "IllegalStateException"
      ],
      "answer": 1,
      "explanation": "Map keys must be immutable (at least in the fields used by equals/hashCode)."
    },
    {
      "question": "Why does Timetable use a TreeMap<LocalTime, ...> for departures?",
      "options": [
        "TreeMap is faster than HashMap for all operations",
        "Keys are ordered, so ceilingKey, floorEntry, tailMap find the nearest departures in O(log n)",
        "HashMap does not support LocalTime",
        "TreeMap is thread-safe"
      ],
      "answer": 1,
      "explanation": "NavigableMap provides lookup of the \"nearest not smaller/not greater\" key, which HashMap lacks."
    }
  ]
}
