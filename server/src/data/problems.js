/**
 * Seed questions: LeetCode-style DSA practice. Each one checks the key idea
 * behind a classic problem; `leetcodeSlug` links to that problem on LeetCode
 * so the user can go and solve it for real. `difficulty` is LeetCode's label
 * when there is a linked problem.
 *
 * `question` + `code` is the natural key, so re-seeding is idempotent.
 */
import { MORE_PROBLEMS } from './problemsMore.js';

const FIRST_PROBLEMS = [
  // ── Arrays & hashing ──────────────────────────────────────────
  {
    topic: 'hashing',
    leetcodeSlug: 'two-sum',
    question: 'Two Sum: what makes the one-pass O(n) solution work?',
    options: [
      'Sort the array, then binary search for each number',
      'A hash map of value → index: for each x, look up target − x before storing x',
      'Two nested loops over every pair',
      'A stack of the numbers seen so far',
    ],
    correctIndex: 1,
    explanation: 'Looking up the complement in a hash map is O(1), so one pass is enough. Sorting would lose the original indexes.',
  },
  {
    topic: 'hashing',
    leetcodeSlug: 'contains-duplicate',
    question: 'Contains Duplicate: what is the usual O(n) approach?',
    options: [
      'Compare every pair of numbers',
      'Add each number to a hash set; seeing one that is already there means true',
      'Binary search for each number',
      'Reverse the array and compare it with the original',
    ],
    correctIndex: 1,
    explanation: 'A hash set gives O(1) membership checks. Sorting first also works, but costs O(n log n).',
  },
  {
    topic: 'hashing',
    leetcodeSlug: 'valid-anagram',
    question: 'Valid Anagram: two strings are anagrams exactly when...',
    options: [
      'they have the same length',
      'every character appears the same number of times in both',
      'one is the other reversed',
      'they start with the same letter',
    ],
    correctIndex: 1,
    explanation: 'Count characters in one string, subtract counts for the other, and check everything ends at zero.',
  },
  {
    topic: 'hashing',
    leetcodeSlug: 'group-anagrams',
    difficulty: 'medium',
    question: 'Group Anagrams: which key puts all anagrams in the same hash-map bucket?',
    options: ["The word's letters, sorted", 'The word length', 'The first letter', 'The word reversed'],
    correctIndex: 0,
    explanation: '"eat", "tea" and "ate" all sort to "aet". Length or first letter would mix in non-anagrams.',
  },
  {
    topic: 'hashing',
    leetcodeSlug: 'top-k-frequent-elements',
    difficulty: 'medium',
    question: 'Top K Frequent Elements: after counting with a hash map, how can you get the top k in O(n)?',
    options: [
      'Bucket sort: put each number in a bucket indexed by its frequency',
      'Binary search on the counts',
      'Push everything onto a stack',
      'Sort the original array',
    ],
    correctIndex: 0,
    explanation: 'A frequency can be at most n, so n + 1 buckets cover them all; read from the highest bucket down.',
  },
  {
    topic: 'arrays',
    leetcodeSlug: 'product-of-array-except-self',
    difficulty: 'medium',
    question: 'Product of Array Except Self (no division): how is answer[i] built?',
    options: [
      'Product of everything to the left of i, times product of everything to the right',
      'Total product divided by nums[i]',
      'Sort the array, then multiply neighbours',
      'nums[i] squared',
    ],
    correctIndex: 0,
    explanation: 'One pass builds prefix products, a second multiplies in suffix products. Division is banned and breaks on zeros.',
  },
  {
    topic: 'arrays',
    leetcodeSlug: 'best-time-to-buy-and-sell-stock',
    question: 'Best Time to Buy and Sell Stock: what does the single pass track?',
    options: [
      'The lowest price so far, and the best (price − lowest) seen',
      'The highest price minus the lowest price overall',
      'The sum of all daily increases',
      'Every possible (buy, sell) pair',
    ],
    correctIndex: 0,
    explanation: 'You must buy before you sell, so max − min overall can be wrong. Summing increases solves the "unlimited trades" variant.',
  },
  {
    topic: 'arrays',
    leetcodeSlug: 'maximum-subarray',
    difficulty: 'medium',
    question: "Maximum Subarray (Kadane's algorithm): the best sum of a subarray ENDING at x is...",
    options: ['max(x, bestEndingBefore + x)', 'bestEndingBefore + x, always', 'the largest element so far', 'x × 2'],
    correctIndex: 0,
    explanation: 'Either extend the previous run or start fresh at x if the previous run would only drag it down.',
  },
  {
    topic: 'arrays',
    leetcodeSlug: 'merge-intervals',
    difficulty: 'medium',
    question: 'Merge Intervals: what is the first step?',
    options: ['Sort the intervals by start', 'Sort them by length', 'Reverse the list', 'Put them in a hash set'],
    correctIndex: 0,
    explanation: 'Once sorted by start, overlapping intervals sit next to each other, so one pass can merge them.',
  },
  {
    topic: 'complexity',
    question: 'What is the time complexity of reading an array element by its index?',
    options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'],
    correctIndex: 0,
    explanation: 'Arrays store elements next to each other, so the address of any index is computed directly.',
  },
  {
    topic: 'complexity',
    question: 'What is the AVERAGE time to look up a key in a hash table?',
    options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'],
    correctIndex: 0,
    explanation: 'Hashing jumps straight to the right bucket. Many collisions can make it slower in the worst case.',
  },

  // ── Two pointers & sliding window ─────────────────────────────
  {
    topic: 'two-pointers',
    leetcodeSlug: 'valid-palindrome',
    question: 'Valid Palindrome: how do you check it with O(1) extra space?',
    options: [
      'Two pointers moving inward from both ends, skipping non-alphanumerics',
      'Store every character in a hash map',
      'Sort the string',
      'Push it onto a heap',
    ],
    correctIndex: 0,
    explanation: 'Compare the characters at both pointers and move them toward the middle until they meet.',
  },
  {
    topic: 'two-pointers',
    leetcodeSlug: 'container-with-most-water',
    difficulty: 'medium',
    question: 'Container With Most Water: pointers start at both ends. Which one moves inward?',
    options: ['The one at the taller line', 'The one at the shorter line', 'Both, every step', 'The one nearer the middle'],
    correctIndex: 1,
    explanation: 'The shorter line limits the area. Moving the taller one can never help, so move the shorter one.',
  },
  {
    topic: 'two-pointers',
    leetcodeSlug: 'move-zeroes',
    question: 'Move Zeroes (in place, keep the order of the other numbers): which idea works?',
    options: [
      'A write pointer: copy each non-zero to the next write position, then fill the rest with zeros',
      'Sort the array in descending order',
      'Swap every zero with the last element',
      'Remove zeros with splice inside a for loop',
    ],
    correctIndex: 0,
    explanation: 'One pointer reads, one writes: non-zeros keep their order and the zeros end up at the back. O(n), O(1) space.',
  },
  {
    topic: 'sliding-window',
    leetcodeSlug: 'longest-substring-without-repeating-characters',
    difficulty: 'medium',
    question: 'Longest Substring Without Repeating Characters: which technique fits?',
    options: [
      'A sliding window with a set (or map) of the characters inside it',
      'Binary search on the string',
      'Sorting the characters',
      'A min-heap of characters',
    ],
    correctIndex: 0,
    explanation: 'Grow the window on the right; when a character repeats, shrink from the left until it is unique again.',
  },

  // ── Stack & queue ─────────────────────────────────────────────
  {
    topic: 'stack',
    question: 'In which order does a stack remove items?',
    options: ['FIFO: first in, first out', 'LIFO: last in, first out', 'Random order', 'Sorted order'],
    correctIndex: 1,
    explanation: 'Like a stack of plates: the last one you put on is the first one you take off.',
  },
  {
    topic: 'stack',
    leetcodeSlug: 'valid-parentheses',
    question: 'Valid Parentheses: which data structure solves it in O(n)?',
    options: ['Queue', 'Stack', 'Heap', 'Hash set'],
    correctIndex: 1,
    explanation: 'Push each opening bracket; each closing bracket must match the top of the stack. The stack must end empty.',
  },
  {
    topic: 'stack',
    leetcodeSlug: 'min-stack',
    difficulty: 'medium',
    question: 'Min Stack: how can getMin() run in O(1)?',
    options: [
      'Scan the whole stack on every call',
      'Keep a second stack holding the minimum at each level',
      'Sort the stack after every push',
      'Store only the smallest value',
    ],
    correctIndex: 1,
    explanation: 'Each push also records min(value, current min); popping both stacks keeps them in step.',
  },
  {
    topic: 'queue',
    question: 'In which order does a queue remove items?',
    options: ['FIFO: first in, first out', 'LIFO: last in, first out', 'Largest first', 'Random order'],
    correctIndex: 0,
    explanation: 'Like a line at a shop: whoever arrived first is served first.',
  },

  // ── Binary search ─────────────────────────────────────────────
  {
    topic: 'binary-search',
    question: 'Binary search only works correctly on a list that is...',
    options: ['sorted', 'reversed', 'free of duplicates', 'shorter than 1000 items'],
    correctIndex: 0,
    explanation: 'Binary search throws away half the list each step, which only makes sense if the order is known.',
  },
  {
    topic: 'binary-search',
    leetcodeSlug: 'binary-search',
    question: 'Binary Search: nums[mid] < target. What next?',
    options: ['Search the left half: hi = mid − 1', 'Search the right half: lo = mid + 1', 'Return mid', 'Start again from index 0'],
    correctIndex: 1,
    explanation: 'Everything at or before mid is smaller than the target, so it can only be to the right.',
  },
  {
    topic: 'complexity',
    question: 'What is the time complexity of binary search?',
    options: ['O(n)', 'O(log n)', 'O(1)', 'O(n log n)'],
    correctIndex: 1,
    explanation: 'Each step halves the remaining range, so it takes about log2(n) steps.',
  },
  {
    topic: 'complexity',
    question: 'What is the worst-case time complexity of linear search?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    correctIndex: 2,
    explanation: 'In the worst case the item is last (or missing), so every one of the n items is checked.',
  },

  // ── Linked lists ──────────────────────────────────────────────
  {
    topic: 'linked-list',
    question: 'What does each node of a singly linked list store?',
    options: [
      'A value and a pointer to the next node',
      'A value and pointers to the next and previous nodes',
      'Only a value',
      'An index into an array',
    ],
    correctIndex: 0,
    explanation: 'Singly linked = one link forward. Doubly linked lists also keep a pointer back.',
  },
  {
    topic: 'linked-list',
    leetcodeSlug: 'reverse-linked-list',
    question: 'Reverse Linked List (iteratively, in place): which pointers do you juggle?',
    options: ['Just one: curr', 'Three: prev, curr and next', 'A copy of the list in an array', 'None, it needs recursion'],
    correctIndex: 1,
    explanation: 'Save next, point curr back at prev, then step prev and curr forward. O(n) time, O(1) space.',
  },
  {
    topic: 'linked-list',
    leetcodeSlug: 'merge-two-sorted-lists',
    question: 'Merge Two Sorted Lists: with lengths m and n, merging takes...',
    options: ['O(m + n)', 'O(m × n)', 'O(log(m + n))', 'O((m + n) log(m + n))'],
    correctIndex: 0,
    explanation: 'Each step takes the smaller head and advances one pointer, so every node is visited once.',
  },
  {
    topic: 'linked-list',
    leetcodeSlug: 'linked-list-cycle',
    question: "Linked List Cycle: how does Floyd's algorithm detect a cycle in O(1) space?",
    options: [
      'Store every visited node in a hash set',
      'A slow pointer moves 1 step and a fast pointer 2; they meet only if there is a cycle',
      'Reverse the list and compare',
      'Count nodes until you reach n',
    ],
    correctIndex: 1,
    explanation: 'In a loop the fast pointer gains one step per move and must catch the slow one. The hash set also works but uses O(n) space.',
  },

  // ── Trees & graphs ────────────────────────────────────────────
  {
    topic: 'trees',
    leetcodeSlug: 'maximum-depth-of-binary-tree',
    question: 'Maximum Depth of Binary Tree: what is the recursive formula?',
    options: [
      'depth(left) + depth(right)',
      '1 + max(depth(left), depth(right))',
      'max(depth(left), depth(right))',
      'the number of leaves',
    ],
    correctIndex: 1,
    explanation: 'A node adds one level on top of its deeper subtree. An empty tree has depth 0.',
  },
  {
    topic: 'trees',
    leetcodeSlug: 'invert-binary-tree',
    question: 'Invert Binary Tree: what do you do at every node?',
    options: ['Swap its left and right children', 'Swap its value with its parent', 'Sort its children', 'Delete its leaves'],
    correctIndex: 0,
    explanation: 'Swap the children, then recurse (or use a queue) on both. Every node is visited once: O(n).',
  },
  {
    topic: 'trees',
    question: 'At most how many nodes can a binary tree have at depth d (the root is depth 0)?',
    options: ['d', '2d', '2^d', 'd²'],
    correctIndex: 2,
    explanation: 'Each level can double the one above: 1, 2, 4, 8... so depth d holds at most 2^d nodes.',
  },
  {
    topic: 'graphs',
    leetcodeSlug: 'binary-tree-level-order-traversal',
    difficulty: 'medium',
    question: 'Which data structure does breadth-first search (BFS) use?',
    options: ['Stack', 'Queue', 'Heap', 'Set only'],
    correctIndex: 1,
    explanation: 'BFS visits nodes level by level, processing them in the order they were discovered: a queue.',
  },
  {
    topic: 'graphs',
    leetcodeSlug: 'number-of-islands',
    difficulty: 'medium',
    question: 'Number of Islands: what happens each time you find land you have not visited?',
    options: [
      'Count one island, then flood-fill (DFS/BFS) all its connected land as visited',
      'Count every land cell separately',
      'Sort the grid rows',
      'Binary search the row',
    ],
    correctIndex: 0,
    explanation: 'Flood-filling marks the whole island at once, so each island is counted exactly once.',
  },

  // ── Heaps ─────────────────────────────────────────────────────
  {
    topic: 'heap',
    leetcodeSlug: 'kth-largest-element-in-an-array',
    difficulty: 'medium',
    question: 'Kth Largest Element in an Array: which heap approach runs in O(n log k)?',
    options: [
      'A min-heap of all n numbers, popped once',
      'A min-heap capped at size k; its top is the answer',
      'A stack of size k',
      'A queue of size k',
    ],
    correctIndex: 1,
    explanation: 'The heap keeps the k largest seen so far; the smallest of those (the top) is the kth largest.',
  },

  // ── Dynamic programming & recursion ───────────────────────────
  {
    topic: 'dp',
    leetcodeSlug: 'climbing-stairs',
    question: 'Climbing Stairs (1 or 2 steps at a time): ways(n) equals...',
    options: ['ways(n − 1) + ways(n − 2)', 'ways(n − 1) × 2', 'n²', 'ways(n − 1) + 1'],
    correctIndex: 0,
    explanation: 'Your last move was either 1 step (from n − 1) or 2 steps (from n − 2). It is the Fibonacci sequence.',
  },
  {
    topic: 'dp',
    leetcodeSlug: 'house-robber',
    difficulty: 'medium',
    question: 'House Robber (no two adjacent houses): the best loot up to house i is...',
    options: [
      'max(rob(i − 1), rob(i − 2) + nums[i])',
      'rob(i − 1) + nums[i]',
      'the sum of the even-indexed houses',
      'the largest single house',
    ],
    correctIndex: 0,
    explanation: 'Either skip house i, or rob it and add the best up to i − 2 (since i − 1 is then off-limits).',
  },
  {
    topic: 'dp',
    leetcodeSlug: 'coin-change',
    difficulty: 'medium',
    question: 'Coin Change: dp[a] = the fewest coins that make amount a. How is it computed?',
    options: [
      'min over each coin c ≤ a of dp[a − c] + 1',
      'dp[a − 1] + 1',
      'a divided by the largest coin',
      'the number of coin types',
    ],
    correctIndex: 0,
    explanation: 'Try every coin as the last one used. Always grabbing the biggest coin (greedy) fails, e.g. coins [1, 3, 4] for 6.',
  },
  {
    topic: 'recursion',
    question: 'What happens when a recursive function has no base case?',
    options: [
      'It returns 0',
      'It keeps calling itself until the call stack overflows',
      'It runs exactly once',
      'It is a syntax error',
    ],
    correctIndex: 1,
    explanation: 'Without a stopping condition every call makes another call, until the stack runs out of space.',
  },

  // ── Sorting ───────────────────────────────────────────────────
  {
    topic: 'sorting',
    question: 'What is the worst-case time complexity of bubble sort?',
    options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
    correctIndex: 2,
    explanation: 'It may need about n passes, each comparing about n pairs: roughly n × n.',
  },
  {
    topic: 'sorting',
    question: 'Merge sort splits the array in half, sorts each half and merges. What is its time complexity?',
    options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
    correctIndex: 1,
    explanation: 'There are log n levels of splitting and each level does O(n) merging work.',
  },
];

export const PROBLEMS = [...FIRST_PROBLEMS, ...MORE_PROBLEMS];
