// Test suites for catalogue problems. Each spec gives a function signature, inputs and a trusted
// reference solution; expected outputs are computed from the reference when the catalogue is built,
// so tests can never drift from the answer key. Inputs after `visible` are hidden from candidates.
// `rules` (optional) completes the short catalogue statement: input format, edge cases, what to return.
const snake = (name) => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

// Deterministic pseudo-random numbers so large hidden inputs are identical on every build.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const randomInts = (n, lo, hi, seed) => {
  const next = rng(seed);
  return Array.from({ length: n }, () => lo + Math.floor(next() * (hi - lo + 1)));
};
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

export const RUNNABLE = [
  {
    title: 'Best Time to Buy and Sell Stock', fn: 'maxProfit', params: ['prices'],
    ref: (p) => { let lo = Infinity; let best = 0; for (const x of p) { lo = Math.min(lo, x); best = Math.max(best, x - lo); } return best; },
    tests: [[[7, 1, 5, 3, 6, 4]], [[7, 6, 4, 3, 1]], [[2, 4, 1]], [[5]], [range(15000, (i) => 15000 - i).concat([20000])], [randomInts(15000, 1, 100000, 7)]],
  },
  {
    title: 'Contains Duplicate', fn: 'containsDuplicate', params: ['nums'],
    ref: (a) => new Set(a).size !== a.length,
    tests: [[[1, 2, 3, 1]], [[1, 2, 3, 4]], [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2]], [[]], [range(15000)], [range(15000).concat([14999])]],
  },
  {
    title: 'Valid Anagram', fn: 'isAnagram', params: ['s', 't'],
    ref: (s, t) => [...s].sort().join('') === [...t].sort().join(''),
    tests: [['anagram', 'nagaram'], ['rat', 'car'], ['a', 'a'], ['ab', 'a'], ['aacc', 'ccac'], ['', '']],
  },
  {
    title: 'Product of Array Except Self', fn: 'productExceptSelf', params: ['nums'],
    ref: (a) => a.map((_, i) => a.reduce((p, x, j) => (i === j ? p : p * x), 1) + 0),
    tests: [[[1, 2, 3, 4]], [[-1, 1, 0, -3, 3]], [[2, 3]], [[0, 0]], [[5, 1, 1, 1, 2]]],
  },
  {
    title: 'Maximum Product Subarray', fn: 'maxProduct', params: ['nums'],
    ref: (a) => { let hi = a[0]; let lo = a[0]; let best = a[0]; for (let i = 1; i < a.length; i += 1) { const c = [a[i], hi * a[i], lo * a[i]]; hi = Math.max(...c); lo = Math.min(...c); best = Math.max(best, hi); } return best; },
    tests: [[[2, 3, -2, 4]], [[-2, 0, -1]], [[-2]], [[-2, 3, -4]], [[0, 2]], [[-1, -2, -3, 0, 1]]],
  },
  {
    title: 'Find Minimum in Rotated Sorted Array', fn: 'findMin', params: ['nums'],
    ref: (a) => Math.min(...a),
    tests: [[[3, 4, 5, 1, 2]], [[4, 5, 6, 7, 0, 1, 2]], [[11, 13, 15, 17]], [[2, 1]], [[1]]],
  },
  {
    title: 'Search in Rotated Sorted Array', fn: 'search', params: ['nums', 'target'],
    ref: (a, t) => a.indexOf(t),
    tests: [[[4, 5, 6, 7, 0, 1, 2], 0], [[4, 5, 6, 7, 0, 1, 2], 3], [[1], 0], [[1, 3], 3], [[5, 1, 3], 5], [[3, 1], 1]],
  },
  {
    title: 'Container With Most Water', fn: 'maxArea', params: ['height'],
    ref: (h) => { let i = 0; let j = h.length - 1; let best = 0; while (i < j) { best = Math.max(best, Math.min(h[i], h[j]) * (j - i)); if (h[i] < h[j]) i += 1; else j -= 1; } return best; },
    tests: [[[1, 8, 6, 2, 5, 4, 8, 3, 7]], [[1, 1]], [[4, 3, 2, 1, 4]], [[1, 2, 1]], [randomInts(12000, 1, 10000, 11)]],
  },
  {
    title: 'Climbing Stairs', fn: 'climbStairs', params: ['n'],
    ref: (n) => { let a = 1; let b = 1; for (let i = 0; i < n; i += 1) [a, b] = [b, a + b]; return a; },
    tests: [[2], [3], [1], [5], [10], [45]],
  },
  {
    title: 'Coin Change', fn: 'coinChange', params: ['coins', 'amount'],
    ref: (coins, amount) => { const dp = Array(amount + 1).fill(Infinity); dp[0] = 0; for (let a = 1; a <= amount; a += 1) for (const c of coins) if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1); return dp[amount] === Infinity ? -1 : dp[amount]; },
    tests: [[[1, 2, 5], 11], [[2], 3], [[1], 0], [[1, 3, 4], 6], [[186, 419, 83, 408], 6249], [[2, 5, 10, 1], 27]],
  },
  {
    title: 'Longest Increasing Subsequence', fn: 'lengthOfLIS', params: ['nums'],
    ref: (a) => { const t = []; for (const x of a) { let lo = 0; let hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } t[lo] = x; } return t.length; },
    tests: [[[10, 9, 2, 5, 3, 7, 101, 18]], [[0, 1, 0, 3, 2, 3]], [[7, 7, 7, 7]], [[1]], [[4, 10, 4, 3, 8, 9]], [randomInts(2500, 1, 100000, 3)]],
  },
  {
    title: 'House Robber', fn: 'rob', params: ['nums'],
    ref: (a) => { let take = 0; let skip = 0; for (const x of a) [take, skip] = [skip + x, Math.max(take, skip)]; return Math.max(take, skip); },
    tests: [[[1, 2, 3, 1]], [[2, 7, 9, 3, 1]], [[5]], [[2, 1, 1, 2]], [[]], [randomInts(5000, 0, 400, 5)]],
  },
  {
    title: 'Unique Paths', fn: 'uniquePaths', params: ['m', 'n'],
    ref: (m, n) => { const dp = Array(n).fill(1); for (let i = 1; i < m; i += 1) for (let j = 1; j < n; j += 1) dp[j] += dp[j - 1]; return dp[n - 1]; },
    tests: [[3, 7], [3, 2], [1, 1], [7, 3], [10, 10], [16, 16]],
  },
  {
    title: 'Jump Game', fn: 'canJump', params: ['nums'],
    ref: (a) => { let reach = 0; for (let i = 0; i < a.length; i += 1) { if (i > reach) return false; reach = Math.max(reach, i + a[i]); } return true; },
    tests: [[[2, 3, 1, 1, 4]], [[3, 2, 1, 0, 4]], [[0]], [[2, 0, 0]], [[1, 0, 1]], [range(12000, (i) => (i === 11999 ? 0 : 1))]],
  },
  {
    title: 'Number of Islands', fn: 'numIslands', params: ['grid'],
    ref: (grid) => { const g = grid.map((r) => [...r]); let count = 0; const fill = (i, j) => { const stack = [[i, j]]; while (stack.length) { const [r, c] = stack.pop(); if (r < 0 || c < 0 || r >= g.length || c >= g[0].length || g[r][c] !== '1') continue; g[r][c] = '0'; stack.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]); } }; for (let i = 0; i < g.length; i += 1) for (let j = 0; j < g[0].length; j += 1) if (g[i][j] === '1') { count += 1; fill(i, j); } return count; },
    tests: [
      [[['1', '1', '1', '1', '0'], ['1', '1', '0', '1', '0'], ['1', '1', '0', '0', '0'], ['0', '0', '0', '0', '0']]],
      [[['1', '1', '0', '0', '0'], ['1', '1', '0', '0', '0'], ['0', '0', '1', '0', '0'], ['0', '0', '0', '1', '1']]],
      [[['0']]],
      [[['1', '0', '1', '0', '1']]],
      [range(60, (i) => range(60, (j) => ((i + j) % 2 === 0 ? '1' : '0')))],
    ],
  },
  {
    title: 'Longest Consecutive Sequence', fn: 'longestConsecutive', params: ['nums'],
    ref: (a) => { const s = new Set(a); let best = 0; for (const x of s) if (!s.has(x - 1)) { let y = x; while (s.has(y + 1)) y += 1; best = Math.max(best, y - x + 1); } return best; },
    tests: [[[100, 4, 200, 1, 3, 2]], [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], [[]], [[1, 2, 0, 1]], [[9]], [randomInts(20000, -50000, 50000, 13)]],
  },
  {
    title: 'Missing Number', fn: 'missingNumber', params: ['nums'],
    ref: (a) => (a.length * (a.length + 1)) / 2 - a.reduce((x, y) => x + y, 0),
    tests: [[[3, 0, 1]], [[0, 1]], [[9, 6, 4, 2, 3, 5, 7, 0, 1]], [[0]], [[1]]],
  },
  {
    title: 'Single Number', fn: 'singleNumber', params: ['nums'],
    ref: (a) => a.reduce((x, y) => x ^ y, 0),
    tests: [[[2, 2, 1]], [[4, 1, 2, 1, 2]], [[1]], [[-3, 7, 7]], [[0, 5, 0]]],
  },
  {
    title: 'Majority Element', fn: 'majorityElement', params: ['nums'],
    ref: (a) => { let c = 0; let v = null; for (const x of a) { if (c === 0) v = x; c += x === v ? 1 : -1; } return v; },
    tests: [[[3, 2, 3]], [[2, 2, 1, 1, 1, 2, 2]], [[1]], [[6, 5, 5]], [[-1, -1, 2]]],
  },
  {
    title: 'Binary Search', fn: 'search', params: ['nums', 'target'],
    ref: (a, t) => a.indexOf(t),
    tests: [[[-1, 0, 3, 5, 9, 12], 9], [[-1, 0, 3, 5, 9, 12], 2], [[5], 5], [[], 1], [[1, 3], 3], [range(20000, (i) => i * 2), 39998]],
  },
  {
    title: 'Trapping Rain Water', fn: 'trap', params: ['height'],
    ref: (h) => { let l = 0; let r = h.length - 1; let lm = 0; let rm = 0; let w = 0; while (l < r) { if (h[l] < h[r]) { lm = Math.max(lm, h[l]); w += lm - h[l]; l += 1; } else { rm = Math.max(rm, h[r]); w += rm - h[r]; r -= 1; } } return w; },
    tests: [[[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], [[4, 2, 0, 3, 2, 5]], [[]], [[3, 3, 3]], [[5, 0, 5]], [randomInts(15000, 0, 1000, 17)]],
  },
  {
    title: 'Longest Common Subsequence', fn: 'longestCommonSubsequence', params: ['text1', 'text2'],
    ref: (a, b) => { let prev = Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i += 1) { const cur = [0]; for (let j = 1; j <= b.length; j += 1) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; } return prev[b.length]; },
    tests: [['abcde', 'ace'], ['abc', 'abc'], ['abc', 'def'], ['bsbininm', 'jmjkbkjkv'], ['', 'a'], ['abcba', 'abcbcba']],
  },
  {
    title: 'Edit Distance', fn: 'minDistance', params: ['word1', 'word2'],
    ref: (a, b) => { let prev = range(b.length + 1); for (let i = 1; i <= a.length; i += 1) { const cur = [i]; for (let j = 1; j <= b.length; j += 1) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j - 1], prev[j], cur[j - 1]); prev = cur; } return prev[b.length]; },
    tests: [['horse', 'ros'], ['intention', 'execution'], ['', ''], ['a', ''], ['abc', 'abc'], ['sunday', 'saturday']],
  },
  {
    title: 'Kth Largest Element in an Array', fn: 'findKthLargest', params: ['nums', 'k'],
    ref: (a, k) => [...a].sort((x, y) => y - x)[k - 1],
    tests: [[[3, 2, 1, 5, 6, 4], 2], [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], [[1], 1], [[2, 1], 2], [[7, 7, 7], 2], [randomInts(20000, -10000, 10000, 19), 500]],
  },
  {
    title: 'Top K Frequent Elements', fn: 'topKFrequent', params: ['nums', 'k'], compare: 'sorted',
    ref: (a, k) => { const m = new Map(); for (const x of a) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((x, y) => y[1] - x[1]).slice(0, k).map((e) => e[0]); },
    tests: [[[1, 1, 1, 2, 2, 3], 2], [[1], 1], [[4, 4, 4, 6, 6, 7, 7, 7, 7], 1], [[5, 5, 9, 9, 9, 1], 2], [[-1, -1, 2, 2, 2, 3], 2]],
  },
  {
    title: 'Valid Palindrome', fn: 'isPalindrome', params: ['s'],
    ref: (s) => { const t = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return t === [...t].reverse().join(''); },
    tests: [['A man, a plan, a canal: Panama'], ['race a car'], [' '], ['0P'], ['ab_a'], ['No lemon, no melon']],
  },
  {
    title: 'Subarray Sum Equals K', fn: 'subarraySum', params: ['nums', 'k'],
    ref: (a, k) => { const m = new Map([[0, 1]]); let s = 0; let c = 0; for (const x of a) { s += x; c += m.get(s - k) || 0; m.set(s, (m.get(s) || 0) + 1); } return c; },
    tests: [[[1, 1, 1], 2], [[1, 2, 3], 3], [[1, -1, 0], 0], [[3], 3], [[0, 0, 0], 0], [randomInts(12000, -50, 50, 23), 25]],
  },
  {
    title: 'Largest Rectangle in Histogram', fn: 'largestRectangleArea', params: ['heights'],
    ref: (h) => { const st = []; let best = 0; for (let i = 0; i <= h.length; i += 1) { const cur = i === h.length ? 0 : h[i]; while (st.length && h[st[st.length - 1]] >= cur) { const height = h[st.pop()]; const left = st.length ? st[st.length - 1] : -1; best = Math.max(best, height * (i - left - 1)); } st.push(i); } return best; },
    tests: [[[2, 1, 5, 6, 2, 3]], [[2, 4]], [[1]], [[6, 2, 5, 4, 5, 1, 6]], [[3, 3, 3, 3]], [range(15000, (i) => i + 1)]],
  },
  {
    title: 'Daily Temperatures', fn: 'dailyTemperatures', params: ['temperatures'],
    ref: (t) => { const out = Array(t.length).fill(0); const st = []; for (let i = 0; i < t.length; i += 1) { while (st.length && t[st[st.length - 1]] < t[i]) { const j = st.pop(); out[j] = i - j; } st.push(i); } return out; },
    tests: [[[73, 74, 75, 71, 69, 72, 76, 73]], [[30, 40, 50, 60]], [[30, 60, 90]], [[90, 80, 70]], [[50]], [range(8000, (i) => 8000 - i).concat([20000])]],
  },
  {
    title: 'Minimum Path Sum', fn: 'minPathSum', params: ['grid'],
    ref: (g) => { const dp = g.map((r) => [...r]); for (let i = 0; i < dp.length; i += 1) for (let j = 0; j < dp[0].length; j += 1) { if (i === 0 && j === 0) continue; dp[i][j] += Math.min(i ? dp[i - 1][j] : Infinity, j ? dp[i][j - 1] : Infinity); } return dp[dp.length - 1][dp[0].length - 1]; },
    tests: [[[[1, 3, 1], [1, 5, 1], [4, 2, 1]]], [[[1, 2, 3], [4, 5, 6]]], [[[7]]], [[[1, 2], [1, 1]]], [[[5, 1, 9, 1], [1, 9, 1, 1]]]],
  },
  {
    title: 'Word Break', fn: 'wordBreak', params: ['s', 'wordDict'],
    ref: (s, words) => { const set = new Set(words); const dp = [true]; for (let i = 1; i <= s.length; i += 1) dp[i] = range(i).some((j) => dp[j] && set.has(s.slice(j, i))); return dp[s.length]; },
    tests: [['leetcode', ['leet', 'code']], ['applepenapple', ['apple', 'pen']], ['catsandog', ['cats', 'dog', 'sand', 'and', 'cat']], ['a', ['b']], ['aaaaaaa', ['aaaa', 'aaa']], [`${'a'.repeat(150)}b`, ['a', 'aa', 'aaa', 'aaaa', 'aaaaa']]],
  },
  {
    title: 'Decode Ways', fn: 'numDecodings', params: ['s'],
    ref: (s) => { let a = 1; let b = s[0] === '0' ? 0 : 1; for (let i = 1; i < s.length; i += 1) { let c = 0; if (s[i] !== '0') c += b; const two = Number(s.slice(i - 1, i + 1)); if (two >= 10 && two <= 26) c += a; [a, b] = [b, c]; } return b; },
    tests: [['12'], ['226'], ['06'], ['10'], ['27'], ['1111111111']],
  },
  {
    title: 'Sqrt(x)', fn: 'mySqrt', params: ['x'],
    ref: (x) => Math.floor(Math.sqrt(x)),
    tests: [[4], [8], [0], [1], [2147395599], [99]],
  },
  {
    title: 'Spiral Matrix', fn: 'spiralOrder', params: ['matrix'],
    ref: (m) => { const out = []; let t = 0; let b = m.length - 1; let l = 0; let r = m[0].length - 1; while (t <= b && l <= r) { for (let j = l; j <= r; j += 1) out.push(m[t][j]); t += 1; for (let i = t; i <= b; i += 1) out.push(m[i][r]); r -= 1; if (t <= b) { for (let j = r; j >= l; j -= 1) out.push(m[b][j]); b -= 1; } if (l <= r) { for (let i = b; i >= t; i -= 1) out.push(m[i][l]); l += 1; } } return out; },
    tests: [[[[1, 2, 3], [4, 5, 6], [7, 8, 9]]], [[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]], [[[1]]], [[[1, 2], [3, 4], [5, 6]]], [[[1, 2, 3]]], [[[1], [2], [3]]]],
  },
  {
    title: 'Koko Eating Bananas', fn: 'minEatingSpeed', params: ['piles', 'h'],
    ref: (piles, h) => { let lo = 1; let hi = Math.max(...piles); while (lo < hi) { const m = (lo + hi) >> 1; if (piles.reduce((s, p) => s + Math.ceil(p / m), 0) <= h) hi = m; else lo = m + 1; } return lo; },
    tests: [[[3, 6, 7, 11], 8], [[30, 11, 23, 4, 20], 5], [[30, 11, 23, 4, 20], 6], [[1], 1], [[312884470], 968709470], [randomInts(8000, 1, 1000000, 29), 20000]],
  },
  {
    title: 'Longest Repeating Character Replacement', fn: 'characterReplacement', params: ['s', 'k'],
    ref: (s, k) => { const c = {}; let l = 0; let hi = 0; let best = 0; for (let r = 0; r < s.length; r += 1) { c[s[r]] = (c[s[r]] || 0) + 1; hi = Math.max(hi, c[s[r]]); while (r - l + 1 - hi > k) { c[s[l]] -= 1; l += 1; } best = Math.max(best, r - l + 1); } return best; },
    tests: [['ABAB', 2], ['AABABBA', 1], ['A', 0], ['ABCDE', 1], ['AAAA', 2], ['BAAAB', 2]],
  },
  {
    title: 'N-Queens II', fn: 'totalNQueens', params: ['n'],
    ref: (n) => { let count = 0; const go = (row, cols, d1, d2) => { if (row === n) { count += 1; return; } for (let c = 0; c < n; c += 1) { const a = 1 << c; const b = 1 << (row + c); const d = 1 << (row - c + n); if (cols & a || d1 & b || d2 & d) continue; go(row + 1, cols | a, d1 | b, d2 | d); } }; go(0, 0, 0, 0); return count; },
    tests: [[4], [1], [2], [5], [6], [8]],
  },
  // --- Batch 1. Inputs are our own. The last one is large enough to stop a slow solution. Each problem
  // also has a Python, a C++, a wrong and a slow solution in server/test/solutions/batch1.js.
  {
    title: 'Max Consecutive Ones III', fn: 'longestOnes', params: ['nums', 'k'],
    rules: 'nums holds only 0s and 1s. Return the length of the longest run. k can be 0.',
    ref: (a, k) => { let l = 0; let zeros = 0; let best = 0; for (let r = 0; r < a.length; r += 1) { if (a[r] === 0) zeros += 1; while (zeros > k) { if (a[l] === 0) zeros -= 1; l += 1; } best = Math.max(best, r - l + 1); } return best; },
    tests: [[[1, 0, 1, 1, 0, 1, 0, 0, 1], 1], [[0, 1, 1, 0, 0, 1, 1, 1, 0, 1], 2], [[1, 1, 0, 1, 1, 1], 0], [[0, 0, 0], 0], [[0, 0], 5], [[1], 1], [range(100000, (i) => (i % 10 === 3 ? 0 : 1)), 9000]],
  },
  {
    title: 'Number of Substrings Containing All Three Characters', fn: 'numberOfSubstrings', params: ['s'],
    rules: 's holds only the letters a, b and c. Each substring must contain every one of them at least once. Equal substrings at different positions count separately.',
    ref: (s) => { const c = { a: 0, b: 0, c: 0 }; let l = 0; let total = 0; for (const x of s) { c[x] += 1; while (c.a && c.b && c.c) { c[s[l]] -= 1; l += 1; } total += l; } return total; },
    tests: [['cabba'], ['aabbcc'], ['abab'], ['bca'], ['c'], ['ccbaacb'], [`${'ab'.repeat(50000)}c`]],
  },
  {
    title: 'Meeting Rooms II', fn: 'minMeetingRooms', params: ['intervals'],
    rules: 'Each interval is [start, end] with start < end, in any order. A meeting that starts exactly when another ends can use the same room. With no meetings, return 0.',
    ref: (list) => { const starts = list.map((x) => x[0]).sort((a, b) => a - b); const ends = list.map((x) => x[1]).sort((a, b) => a - b); let done = 0; let best = 0; for (let i = 0; i < starts.length; i += 1) { while (ends[done] <= starts[i]) done += 1; best = Math.max(best, i + 1 - done); } return best; },
    tests: [[[[1, 4], [3, 6], [5, 9], [2, 8]]], [[[9, 12], [4, 9], [12, 15]]], [[[2, 11], [3, 5], [5, 7], [6, 10]]], [[]], [[[6, 7]]], [[[1, 9], [1, 9], [1, 9], [9, 10]]], [range(60000, (i) => [i % 7, (i % 7) + 1 + (i % 3)])]],
  },
  {
    title: 'Partition Labels', fn: 'partitionLabels', params: ['s'],
    rules: 's holds lowercase letters. Return the lengths of the parts, from left to right.',
    ref: (s) => { const last = {}; for (let i = 0; i < s.length; i += 1) last[s[i]] = i; const parts = []; let start = 0; let end = 0; for (let i = 0; i < s.length; i += 1) { end = Math.max(end, last[s[i]]); if (i === end) { parts.push(i - start + 1); start = i + 1; } } return parts; },
    tests: [['mommapoppy'], ['xyz'], ['levelupnow'], ['q'], ['zzzz'], ['abcda'], [range(8, (b) => range(12500, (i) => 'abcdefghijklmnopqrstuvwx'[b * 3 + (i % 3)]).join('')).join('')]],
  },
  {
    title: 'Merge Sort an Array', fn: 'mergeSort', params: ['nums'],
    rules: 'Return the numbers in ascending order. The array may be empty and may hold negative numbers and duplicates.',
    ref: (nums) => { let a = nums; const n = a.length; for (let w = 1; w < n; w *= 2) { const out = []; for (let lo = 0; lo < n; lo += 2 * w) { const mid = Math.min(lo + w, n); const hi = Math.min(lo + 2 * w, n); let i = lo; let j = mid; while (i < mid || j < hi) { if (j >= hi || (i < mid && a[i] <= a[j])) { out.push(a[i]); i += 1; } else { out.push(a[j]); j += 1; } } } a = out; } return a; },
    tests: [[[14, 3, 27, 3, 8]], [[-6, 40, 0, -15, 9]], [[1, 2, 10, 21]], [[]], [[77]], [[5, 5, 5]], [range(80000, (i) => 9 - Math.floor(i / 8000))]],
  },
  {
    title: 'Largest Perimeter Triangle', fn: 'largestPerimeter', params: ['nums'],
    rules: 'Pick three different positions. Two sides together must be longer than the third. Return 0 if no triangle is possible.',
    ref: (nums) => { const a = [...nums].sort((x, y) => y - x); for (let i = 0; i + 2 < a.length; i += 1) if (a[i + 1] + a[i + 2] > a[i]) return a[i] + a[i + 1] + a[i + 2]; return 0; },
    tests: [[[4, 9, 7, 20, 8]], [[1, 3, 4]], [[6, 6, 6, 1]], [[5, 1, 2, 9, 30]], [[2, 3, 4]], [[11, 5, 5, 10, 100]], [randomInts(4000, 1, 100000, 41)]],
  },
  {
    title: 'Assign Cookies', fn: 'findContentChildren', params: ['greed', 'sizes'],
    rules: 'A child is content with one cookie whose size is at least their greed. Each cookie goes to at most one child. Return the number of content children.',
    ref: (greed, sizes) => { const g = [...greed].sort((a, b) => a - b); const s = [...sizes].sort((a, b) => a - b); let child = 0; for (const size of s) if (child < g.length && g[child] <= size) child += 1; return child; },
    tests: [[[4, 2, 7], [3, 8]], [[5, 1, 3], [1, 3, 5, 9]], [[6, 9], [2, 5]], [[3], []], [[], [4, 4]], [[2, 2, 2], [2, 1, 2]], [range(90000, (i) => 1 + ((i * 7) % 9)), range(90000, (i) => 1 + ((i * 5) % 8))]],
  },
  {
    title: 'Candy', fn: 'candy', params: ['ratings'],
    rules: 'The children stand in a line and each gets at least one candy. Neighbours with equal ratings may get different amounts. Return the total number of candies.',
    ref: (r) => { const c = r.map(() => 1); for (let i = 1; i < r.length; i += 1) if (r[i] > r[i - 1]) c[i] = c[i - 1] + 1; for (let i = r.length - 2; i >= 0; i -= 1) if (r[i] > r[i + 1]) c[i] = Math.max(c[i], c[i + 1] + 1); return c.reduce((a, b) => a + b, 0); },
    tests: [[[3, 5, 4, 2]], [[2, 6, 6, 1]], [[1, 4, 7, 9]], [[8]], [[5, 5, 5, 5]], [[9, 7, 4, 1, 3, 2]], [range(55000, (i) => 55000 - i)]],
  },
  {
    title: 'Count Primes', fn: 'countPrimes', params: ['n'],
    rules: 'Count the primes that are strictly less than n. n is at most 2,000,000.',
    ref: (n) => { const composite = new Uint8Array(Math.max(n, 2)); let count = 0; for (let i = 2; i < n; i += 1) { if (composite[i]) continue; count += 1; for (let j = i * i; j < n; j += i) composite[j] = 1; } return count; },
    tests: [[13], [30], [100], [2], [3], [5000], [2000000]],
  },
  {
    title: 'Modular Exponentiation', fn: 'modPow', params: ['a', 'b', 'm'],
    rules: 'a and b are from 0 to 2,000,000,000, and m is from 1 to 1,000,000. Anything to the power 0 is 1, before taking the remainder.',
    ref: (a, b, m) => { let result = 1 % m; let base = a % m; let e = b; while (e > 0) { if (e % 2 === 1) result = (result * base) % m; base = (base * base) % m; e = Math.floor(e / 2); } return result; },
    tests: [[3, 5, 7], [12, 2, 50], [7, 200, 13], [9, 0, 4], [6, 0, 1], [0, 8, 5], [123456789, 2000000000, 999983]],
  },
  // --- Batch 2. As batch 1, with solutions in server/test/solutions/batch2.js. Where a problem can have
  // several right answers, every input here has exactly one (solutions.test.js lists them all to check).
  {
    title: 'Best Time to Buy and Sell Stock II', fn: 'maxProfit', params: ['prices'],
    rules: 'prices[i] is the price on day i. You may sell and buy again on the same day. Return 0 if no profit is possible.',
    ref: (p) => { let total = 0; for (let i = 1; i < p.length; i += 1) total += Math.max(0, p[i] - p[i - 1]); return total; },
    tests: [[[4, 9, 2, 6, 3, 8]], [[2, 5, 11]], [[12, 7, 3]], [[6]], [[3, 3, 3]], [[8, 1, 1, 5, 4, 4, 10]], [randomInts(100000, 0, 9, 51)]],
  },
  {
    title: 'Gas Station', fn: 'canCompleteCircuit', params: ['gas', 'cost'],
    rules: 'gas[i] is the fuel you collect at station i, and cost[i] is the fuel needed to drive from station i to the next one. After the last station comes the first. You start with an empty tank. Return the index of the starting station, or -1. No test has more than one possible starting station.',
    ref: (gas, cost) => { let start = 0; let tank = 0; let total = 0; for (let i = 0; i < gas.length; i += 1) { tank += gas[i] - cost[i]; total += gas[i] - cost[i]; if (tank < 0) { tank = 0; start = i + 1; } } return total < 0 ? -1 : start; },
    tests: [[[3, 1, 6, 2], [4, 4, 1, 3]], [[2, 5, 1], [3, 4, 2]], [[4, 0, 9, 1], [2, 6, 3, 1]], [[5], [4]], [[3], [8]], [[1, 9, 0, 0, 2], [3, 1, 3, 3, 1]], [range(80000, () => 2), range(80000, (i) => (i === 79998 ? 80001 : 1))]],
  },
  {
    title: 'First Missing Positive', fn: 'firstMissingPositive', params: ['nums'],
    rules: 'The array can hold negative numbers, zeros and duplicates, in any order. Positive means 1 or more.',
    ref: (a) => { const seen = new Uint8Array(a.length + 2); for (const x of a) if (x > 0 && x <= a.length) seen[x] = 1; let i = 1; while (seen[i]) i += 1; return i; },
    tests: [[[2, 1, 6, 1, 3]], [[5, -2, 9]], [[4, 2, 1, 3]], [[1]], [[0, -4]], [[2, 2, 2]], [range(120000, () => 0).concat(range(25000, (i) => 25000 - i))]],
  },
  {
    title: "Pascal's Triangle", fn: 'generate', params: ['numRows'],
    rules: 'The first row is [1]. Every other row starts and ends with 1, and each number between is the sum of the two above it. numRows is from 1 to 34.',
    ref: (n) => { const rows = [[1]]; while (rows.length < n) { const last = rows[rows.length - 1]; rows.push([1, ...last.slice(1).map((x, i) => x + last[i]), 1]); } return rows; },
    tests: [[4], [2], [6], [1], [3], [12], [34]],
  },
  {
    title: 'Minimum Size Subarray Sum', fn: 'minSubArrayLen', params: ['target', 'nums'],
    rules: 'Return the length of the shortest run of neighbouring numbers whose sum is at least target, or 0 if there is none.',
    ref: (target, a) => { let l = 0; let sum = 0; let best = Infinity; for (let r = 0; r < a.length; r += 1) { sum += a[r]; while (sum >= target) { best = Math.min(best, r - l + 1); sum -= a[l]; l += 1; } } return best === Infinity ? 0 : best; },
    tests: [[10, [4, 1, 5, 3, 6, 2]], [6, [1, 2, 9, 1]], [20, [3, 4, 5]], [5, [5]], [12, [2, 4, 6]], [3, [1, 1, 1, 1]], [156000, range(150000, (i) => (i % 10 === 3 ? 2 : 1))]],
  },
  {
    title: 'Permutation in String', fn: 'checkInclusion', params: ['s1', 's2'],
    rules: 'Return true if some run of neighbouring letters in s2 uses exactly the letters of s1, each the same number of times, in any order. Both strings hold lowercase letters, and s1 is not empty.',
    ref: (p, s) => { const need = {}; for (const c of p) need[c] = (need[c] || 0) + 1; let missing = p.length; for (let i = 0; i < s.length; i += 1) { if (need[s[i]] > 0) missing -= 1; need[s[i]] = (need[s[i]] || 0) - 1; if (i >= p.length) { const out = s[i - p.length]; need[out] += 1; if (need[out] > 0) missing += 1; } if (missing === 0) return true; } return false; },
    tests: [['tac', 'xxcatyy'], ['noon', 'nnonn'], ['odd', 'dodge'], ['z', 'z'], ['long', 'log'], ['aab', 'abbaba'], [`${'a'.repeat(33750)}${'b'.repeat(33750)}`, `${'aab'.repeat(38000)}${'b'.repeat(21600)}`]],
  },
  {
    title: 'Find All Anagrams in a String', fn: 'findAnagrams', params: ['s', 'p'], compare: 'sorted',
    rules: 'An anagram uses exactly the letters of p, each the same number of times. Matches may overlap. Return the start indices in any order. Both strings hold lowercase letters, and p is not empty.',
    ref: (s, p) => { const need = {}; for (const c of p) need[c] = (need[c] || 0) + 1; let missing = p.length; const found = []; for (let i = 0; i < s.length; i += 1) { if (need[s[i]] > 0) missing -= 1; need[s[i]] = (need[s[i]] || 0) - 1; if (i >= p.length) { const out = s[i - p.length]; need[out] += 1; if (need[out] > 0) missing += 1; } if (missing === 0) found.push(i - p.length + 1); } return found; },
    tests: [['stopspot', 'post'], ['eeee', 'ee'], ['planet', 'zoo'], ['k', 'k'], ['ab', 'abc'], ['noonono', 'noo'], [`${'aab'.repeat(38000)}${'b'.repeat(21600)}`, `${'a'.repeat(33750)}${'b'.repeat(33750)}`]],
  },
  {
    title: 'Minimum Window Substring', fn: 'minWindow', params: ['s', 't'],
    rules: 'If a letter appears twice in t, the window needs it twice. Capital and small letters are different. Return an empty string if there is no such window. No test has two different shortest windows.',
    ref: (s, t) => { const need = {}; for (const c of t) need[c] = (need[c] || 0) + 1; let missing = t.length; let l = 0; let from = 0; let size = Infinity; for (let r = 0; r < s.length; r += 1) { if (need[s[r]] > 0) missing -= 1; need[s[r]] = (need[s[r]] || 0) - 1; while (missing === 0) { if (r - l + 1 < size) { size = r - l + 1; from = l; } need[s[l]] += 1; if (need[s[l]] > 0) missing += 1; l += 1; } } return size === Infinity ? '' : s.slice(from, from + size); },
    tests: [['xaybzcab', 'abc'], ['paperplane', 'ppl'], ['hello', 'lol'], ['a', 'b'], ['Qq', 'q'], ['go', 'gogo'], [`${'ab'.repeat(50000)}c`, 'cab']],
  },
  {
    title: 'Sliding Window Maximum', fn: 'maxSlidingWindow', params: ['nums', 'k'],
    rules: 'The window moves one position at a time from left to right. Return one maximum for each position. k is from 1 to the length of nums.',
    ref: (a, k) => { const n = a.length; const left = [...a]; const right = [...a]; for (let i = 1; i < n; i += 1) if (i % k) left[i] = Math.max(left[i], left[i - 1]); for (let i = n - 2; i >= 0; i -= 1) if ((i + 1) % k) right[i] = Math.max(right[i], right[i + 1]); const out = []; for (let i = 0; i + k <= n; i += 1) out.push(Math.max(right[i], left[i + k - 1])); return out; },
    tests: [[[4, 2, 7, 1, 1, 3], 2], [[9, 5, 6, 2, 8], 3], [[-3, -8, -1], 1], [[6], 1], [[2, 9, 4], 3], [[7, 7, 5, 5, 5], 2], [range(170000, (i) => (i * 7) % 10), 85000]],
  },
  {
    title: 'Longest Common Prefix', fn: 'longestCommonPrefix', params: ['strs'],
    rules: 'The list has at least one string, and a string may be empty. Return an empty string if there is no shared prefix.',
    ref: (list) => { let n = 0; while (n < list[0].length && list.every((s) => s[n] === list[0][n])) n += 1; return list[0].slice(0, n); },
    tests: [[['stone', 'storm', 'stop']], [['tree', 'trap', 'tree']], [['sun', 'moon']], [['alone']], [['', 'abc']], [['car', 'carpet', 'cart']], [range(2000, (i) => `${'interview'.repeat(5)}${i}`)]],
  },
  {
    title: 'Roman to Integer', fn: 'romanToInt', params: ['s'],
    rules: 'I, V, X, L, C, D and M are 1, 5, 10, 50, 100, 500 and 1000. A smaller symbol before a larger one is subtracted: IV is 4 and CM is 900. The numeral is valid and from 1 to 3999.',
    ref: (s) => { const value = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; let total = 0; let last = 0; for (let i = s.length - 1; i >= 0; i -= 1) { const v = value[s[i]]; total += v < last ? -v : v; last = Math.max(last, v); } return total; },
    tests: [['XXVII'], ['XCIV'], ['CDXLVI'], ['I'], ['IX'], ['MMMCMXCIX'], ['MMMDCCCLXXXVIII']],
  },
  {
    title: 'Longest Palindromic Substring', fn: 'longestPalindrome', params: ['s'],
    rules: 'A palindrome reads the same in both directions. No test has two different longest palindromes.',
    ref: (s) => { let from = 0; let size = 0; for (let mid = 0; mid < s.length; mid += 1) for (const odd of [0, 1]) { let l = mid; let r = mid + odd; while (l >= 0 && r < s.length && s[l] === s[r]) { l -= 1; r += 1; } if (r - l - 1 > size) { size = r - l - 1; from = l + 1; } } return s.slice(from, from + size); },
    tests: [['xlevelz'], ['mnoonp'], ['banana'], ['t'], ['cccc'], ['abacabadd'], [`${'a'.repeat(1100)}b${'a'.repeat(180)}`]],
  },
  {
    title: 'Search Insert Position', fn: 'searchInsert', params: ['nums', 'target'],
    rules: 'nums is in ascending order, has at least one number and has no duplicates.',
    ref: (a, x) => { let lo = 0; let hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; },
    tests: [[[2, 4, 9, 12], 9], [[2, 4, 9, 12], 5], [[2, 4, 9, 12], 20], [[7], 3], [[7], 7], [[-9, -3, 0], -5], [range(15000, (i) => i * 3), 40000]],
  },
  {
    title: 'Find First and Last Position of Element in Sorted Array', fn: 'searchRange', params: ['nums', 'target'],
    rules: 'nums is in ascending order, may have duplicates and may be empty. Return [first, last], or [-1, -1] if the target is not there.',
    ref: (a, x) => { const find = (v) => { let lo = 0; let hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; }; const first = find(x); return a[first] === x ? [first, find(x + 1) - 1] : [-1, -1]; },
    tests: [[[1, 4, 4, 4, 9], 4], [[2, 3, 6, 8], 6], [[2, 3, 6, 8], 5], [[], 1], [[5, 5], 5], [[1, 2, 2], 2], [range(30000, (i) => Math.floor(i / 6000)), 3]],
  },
  {
    title: 'Search a 2D Matrix', fn: 'searchMatrix', params: ['matrix', 'target'],
    rules: 'The matrix has at least one row and one column. Return true or false.',
    ref: (m, x) => { const w = m[0].length; let lo = 0; let hi = m.length * w - 1; while (lo <= hi) { const mid = (lo + hi) >> 1; const v = m[Math.floor(mid / w)][mid % w]; if (v === x) return true; if (v < x) lo = mid + 1; else hi = mid - 1; } return false; },
    tests: [[[[2, 5, 8], [11, 14, 19], [23, 30, 42]], 14], [[[2, 5, 8], [11, 14, 19], [23, 30, 42]], 20], [[[4, 6], [9, 12]], 9], [[[3]], 3], [[[3]], 1], [[[1, 2, 6]], 6], [range(150, (r) => range(100, (c) => (r * 100 + c) * 2)), 29997]],
  },
];

// C++ signatures: [return type, ...parameter types], in the same order as `params`.
const V = 'vector<int>&';
const S = 'string';
const CPP = {
  'Best Time to Buy and Sell Stock': ['int', V],
  'Contains Duplicate': ['bool', V],
  'Valid Anagram': ['bool', S, S],
  'Product of Array Except Self': ['vector<int>', V],
  'Maximum Product Subarray': ['int', V],
  'Find Minimum in Rotated Sorted Array': ['int', V],
  'Search in Rotated Sorted Array': ['int', V, 'int'],
  'Container With Most Water': ['int', V],
  'Climbing Stairs': ['int', 'int'],
  'Coin Change': ['int', V, 'int'],
  'Longest Increasing Subsequence': ['int', V],
  'House Robber': ['int', V],
  'Unique Paths': ['int', 'int', 'int'],
  'Jump Game': ['bool', V],
  'Number of Islands': ['int', 'vector<vector<char>>&'],
  'Longest Consecutive Sequence': ['int', V],
  'Missing Number': ['int', V],
  'Single Number': ['int', V],
  'Majority Element': ['int', V],
  'Binary Search': ['int', V, 'int'],
  'Trapping Rain Water': ['int', V],
  'Longest Common Subsequence': ['int', S, S],
  'Edit Distance': ['int', S, S],
  'Kth Largest Element in an Array': ['int', V, 'int'],
  'Top K Frequent Elements': ['vector<int>', V, 'int'],
  'Valid Palindrome': ['bool', S],
  'Subarray Sum Equals K': ['int', V, 'int'],
  'Largest Rectangle in Histogram': ['int', V],
  'Daily Temperatures': ['vector<int>', V],
  'Minimum Path Sum': ['int', 'vector<vector<int>>&'],
  'Word Break': ['bool', S, 'vector<string>&'],
  'Decode Ways': ['int', S],
  'Sqrt(x)': ['int', 'int'],
  'Spiral Matrix': ['vector<int>', 'vector<vector<int>>&'],
  'Koko Eating Bananas': ['int', V, 'int'],
  'Longest Repeating Character Replacement': ['int', S, 'int'],
  'N-Queens II': ['int', 'int'],
  'Max Consecutive Ones III': ['int', V, 'int'],
  'Number of Substrings Containing All Three Characters': ['int', S],
  'Meeting Rooms II': ['int', 'vector<vector<int>>&'],
  'Partition Labels': ['vector<int>', S],
  'Merge Sort an Array': ['vector<int>', V],
  'Largest Perimeter Triangle': ['int', V],
  'Assign Cookies': ['int', V, V],
  Candy: ['int', V],
  'Count Primes': ['int', 'int'],
  'Modular Exponentiation': ['int', 'int', 'int', 'int'],
  'Best Time to Buy and Sell Stock II': ['int', V],
  'Gas Station': ['int', V, V],
  'First Missing Positive': ['int', V],
  "Pascal's Triangle": ['vector<vector<int>>', 'int'],
  'Minimum Size Subarray Sum': ['int', 'int', V],
  'Permutation in String': ['bool', S, S],
  'Find All Anagrams in a String': ['vector<int>', S, S],
  'Minimum Window Substring': [S, S, S],
  'Sliding Window Maximum': ['vector<int>', V, 'int'],
  'Longest Common Prefix': [S, 'vector<string>&'],
  'Roman to Integer': ['int', S],
  'Longest Palindromic Substring': [S, S],
  'Search Insert Position': ['int', V, 'int'],
  'Find First and Last Position of Element in Sorted Array': ['vector<int>', V, 'int'],
  'Search a 2D Matrix': ['bool', 'vector<vector<int>>&', 'int'],
};

/** C++ fields for a function: name, typed signature and starter code. */
export function cppFields(fn, [ret, ...types], names) {
  const params = types.map((type, i) => `${type} ${names[i]}`).join(', ');
  return {
    functionName: fn,
    signature: { ret, params: types },
    starter: `#include <bits/stdc++.h>\nusing namespace std;\n\n${ret} ${fn}(${params}) {\n    \n}\n`,
  };
}

/** Turn a spec into the Problem fields that make it runnable against tests. */
export function buildRunnable(spec) {
  const visible = spec.visible ?? 3;
  const python = snake(spec.fn);
  const args = spec.params.join(', ');
  if (!CPP[spec.title]) throw new Error(`Runnable problem "${spec.title}" has no C++ signature`);
  const cpp = cppFields(spec.fn, CPP[spec.title], spec.params);
  return {
    functionName: { python, javascript: spec.fn, cpp: cpp.functionName },
    cppSignature: cpp.signature,
    starterCode: {
      python: `def ${python}(${spec.params.map(snake).join(', ')}):\n    pass\n`,
      javascript: `function ${spec.fn}(${args}) {\n}\n`,
      cpp: cpp.starter,
    },
    compare: spec.compare || 'exact',
    testCases: spec.tests.map((input, i) => ({
      input,
      expected: spec.ref(...structuredClone(input)),
      hidden: i >= visible,
    })),
  };
}
