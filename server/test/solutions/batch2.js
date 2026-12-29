// Solutions that prove the batch 2 test suites. The fields are explained in batch1.js. Two more here:
//   answers   lists every right answer, for problems that can have several: each input must have one
//   slowPasses  languages where the slow solution can still finish in time in the sandbox: a known gap
//   noSlow    why no slow solution can be caught, for problems where even a simple one is fast
const one = (next, lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
const ints = (next, min, max, lo, hi) => Array.from({ length: one(next, min, max) }, () => one(next, lo, hi));
const text = (next, min, max, abc) => ints(next, min, max, 0, abc.length - 1).map((i) => abc[i]).join('');
const sorted = (list) => [...list].sort((a, b) => a - b);
const unique = (list) => [...new Set(list)];

/** Every different substring of the same length as `best` that passes the test. */
const sameLength = (s, best, passes) => unique(Array.from({ length: s.length - best.length + 1 }, (_, i) => s.slice(i, i + best.length))).filter(passes);

const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n) => { let left = n; let s = ''; for (const [v, r] of ROMAN) while (left >= v) { s += r; left -= v; } return s; };

export const SOLUTIONS = {
  'Best Time to Buy and Sell Stock II': {
    random: (next) => [ints(next, 1, 9, 0, 12)],
    python: `
def max_profit(prices):
    cash, hold = 0, float("-inf")
    for p in prices:
        cash, hold = max(cash, hold + p), max(hold, cash - p)
    return cash
`,
    cpp: `
int maxProfit(vector<int>& p) {
    int i = 0, n = p.size(), total = 0;
    while (i + 1 < n) {
        while (i + 1 < n && p[i + 1] <= p[i]) ++i;
        int low = p[i];
        while (i + 1 < n && p[i + 1] >= p[i]) ++i;
        total += p[i] - low;
    }
    return total;
}
`,
    wrongIs: 'makes only one trade',
    wrong: `function maxProfit(prices) {
  let low = Infinity, best = 0;
  for (const p of prices) { low = Math.min(low, p); best = Math.max(best, p - low); }
  return best;
}`,
    slowIs: 'tries every earlier buying day for each selling day',
    slow: {
      javascript: `function maxProfit(p) {
  const best = p.map(() => 0);
  for (let i = 1; i < p.length; i += 1) { best[i] = best[i - 1]; for (let j = 0; j < i; j += 1) { const v = best[j] + p[i] - p[j]; if (v > best[i]) best[i] = v; } }
  return best[p.length - 1];
}`,
      python: `
def max_profit(p):
    best = [0] * len(p)
    for i in range(1, len(p)):
        best[i] = max(best[i - 1], max(best[j] + p[i] - p[j] for j in range(i)))
    return best[-1]
`,
      cpp: `
int maxProfit(vector<int>& p) {
    int n = p.size(); vector<int> best(n);
    for (int i = 1; i < n; ++i) { best[i] = best[i - 1]; for (int j = 0; j < i; ++j) best[i] = max(best[i], best[j] + p[i] - p[j]); }
    return best[n - 1];
}
`,
    },
  },

  'Gas Station': {
    random: (next) => { const n = one(next, 1, 6); return [ints(next, n, n, 0, 6), ints(next, n, n, 0, 6)]; },
    // Start i works if the tank never drops below zero from there, first to the end and then around.
    answers: ([gas, cost]) => {
      const n = gas.length;
      const sum = [0];
      gas.forEach((g, i) => sum.push(sum[i] + g - cost[i]));
      const lowAfter = Array(n + 1).fill(Infinity);
      for (let i = n - 1; i >= 0; i -= 1) lowAfter[i] = Math.min(lowAfter[i + 1], sum[i + 1]);
      const found = [];
      let lowBefore = Infinity;
      for (let i = 0; i < n; i += 1) {
        lowBefore = Math.min(lowBefore, sum[i]);
        if (lowAfter[i] >= sum[i] && sum[n] + lowBefore >= sum[i]) found.push(i);
      }
      return found.length ? found : [-1];
    },
    python: `
def can_complete_circuit(gas, cost):
    if sum(gas) < sum(cost):
        return -1
    tank, lowest, start = 0, 0, 0
    for i in range(len(gas)):
        tank += gas[i] - cost[i]
        if tank < lowest:
            lowest, start = tank, i + 1
    return start
`,
    cpp: `
int canCompleteCircuit(vector<int>& gas, vector<int>& cost) {
    int start = (int)gas.size() - 1, end = 0;
    long long tank = gas[start] - cost[start];
    while (start > end) {
        if (tank >= 0) { tank += gas[end] - cost[end]; ++end; }
        else { --start; tank += gas[start] - cost[start]; }
    }
    return tank >= 0 ? start : -1;
}
`,
    wrongIs: 'starts at the first station that can reach the next one',
    wrong: `function canCompleteCircuit(gas, cost) {
  if (gas.reduce((a, b) => a + b, 0) < cost.reduce((a, b) => a + b, 0)) return -1;
  return gas.findIndex((g, i) => g >= cost[i]);
}`,
    slowIs: 'drives the route from every station',
    slow: {
      javascript: `function canCompleteCircuit(gas, cost) {
  const n = gas.length;
  for (let s = 0; s < n; s += 1) { let tank = 0, k = 0; for (; k < n; k += 1) { const i = (s + k) % n; tank += gas[i] - cost[i]; if (tank < 0) break; } if (k === n) return s; }
  return -1;
}`,
      python: `
def can_complete_circuit(gas, cost):
    n = len(gas)
    for s in range(n):
        tank = 0
        for k in range(n):
            tank += gas[(s + k) % n] - cost[(s + k) % n]
            if tank < 0:
                break
        else:
            return s
    return -1
`,
      cpp: `
int canCompleteCircuit(vector<int>& gas, vector<int>& cost) {
    int n = gas.size();
    for (int s = 0; s < n; ++s) { int tank = 0, k = 0; for (; k < n; ++k) { int i = (s + k) % n; tank += gas[i] - cost[i]; if (tank < 0) break; } if (k == n) return s; }
    return -1;
}
`,
    },
  },

  'First Missing Positive': {
    random: (next) => [ints(next, 0, 9, -3, 8)],
    python: `
def first_missing_positive(nums):
    seen = set(nums)
    x = 1
    while x in seen:
        x += 1
    return x
`,
    cpp: `
int firstMissingPositive(vector<int>& a) {
    int n = a.size();
    for (int i = 0; i < n; ++i) while (a[i] > 0 && a[i] <= n && a[a[i] - 1] != a[i]) swap(a[i], a[a[i] - 1]);
    for (int i = 0; i < n; ++i) if (a[i] != i + 1) return i + 1;
    return n + 1;
}
`,
    wrongIs: 'sorts, but forgets that numbers can repeat',
    wrong: `function firstMissingPositive(nums) {
  const a = nums.filter((x) => x > 0).sort((x, y) => x - y);
  for (let i = 0; i < a.length; i += 1) if (a[i] !== i + 1) return i + 1;
  return a.length + 1;
}`,
    slowIs: 'searches the whole array for 1, then 2, then 3',
    // Only a much bigger download would stop this everywhere. A fast browser also finishes it in JavaScript.
    slowPasses: ['cpp'],
    slow: {
      javascript: `function firstMissingPositive(nums) {
  for (let x = 1; ; x += 1) { let found = false; for (let i = 0; i < nums.length; i += 1) if (nums[i] === x) { found = true; break; } if (!found) return x; }
}`,
      python: `
def first_missing_positive(nums):
    x = 1
    while x in nums:
        x += 1
    return x
`,
      cpp: `
int firstMissingPositive(vector<int>& nums) {
    for (int x = 1; ; ++x) { bool found = false; for (int v : nums) if (v == x) { found = true; break; } if (!found) return x; }
}
`,
    },
  },

  "Pascal's Triangle": {
    random: (next) => [one(next, 1, 20)],
    python: `
from math import comb

def generate(num_rows):
    return [[comb(r, c) for c in range(r + 1)] for r in range(num_rows)]
`,
    cpp: `
vector<vector<int>> generate(int numRows) {
    vector<vector<int>> rows;
    for (int r = 0; r < numRows; ++r) {
        vector<int> row{1};
        for (int c = 1; c <= r; ++c) row.push_back((long long)row.back() * (r - c + 1) / c);
        rows.push_back(row);
    }
    return rows;
}
`,
    wrongIs: 'updates a row in place from the left, so it adds new values',
    wrong: `function generate(numRows) {
  const rows = []; let row = [];
  for (let r = 0; r < numRows; r += 1) { row = [...row, 1]; for (let c = 1; c < r; c += 1) row[c] += row[c - 1]; rows.push(row); }
  return rows;
}`,
    slowIs: 'works out every number by recursion, without saving results',
    slow: {
      javascript: `function generate(n) {
  const cell = (r, c) => (c === 0 || c === r ? 1 : cell(r - 1, c - 1) + cell(r - 1, c));
  return Array.from({ length: n }, (_, r) => Array.from({ length: r + 1 }, (__, c) => cell(r, c)));
}`,
      python: `
def generate(n):
    def cell(r, c):
        return 1 if c in (0, r) else cell(r - 1, c - 1) + cell(r - 1, c)
    return [[cell(r, c) for c in range(r + 1)] for r in range(n)]
`,
      cpp: `
int cell(int r, int c) { return c == 0 || c == r ? 1 : cell(r - 1, c - 1) + cell(r - 1, c); }
vector<vector<int>> generate(int n) {
    vector<vector<int>> rows(n);
    for (int r = 0; r < n; ++r) for (int c = 0; c <= r; ++c) rows[r].push_back(cell(r, c));
    return rows;
}
`,
    },
  },

  'Minimum Size Subarray Sum': {
    random: (next) => [one(next, 1, 25), ints(next, 1, 9, 1, 8)],
    python: `
from bisect import bisect_left
from itertools import accumulate

def min_sub_array_len(target, nums):
    sums = [0] + list(accumulate(nums))
    best = len(nums) + 1
    for i, before in enumerate(sums):
        j = bisect_left(sums, before + target)
        if j < len(sums):
            best = min(best, j - i)
    return best if best <= len(nums) else 0
`,
    cpp: `
int minSubArrayLen(int target, vector<int>& a) {
    int n = a.size(), lo = 1, hi = n + 1;
    auto works = [&](int len) {
        long long sum = 0;
        for (int i = 0; i < n; ++i) { sum += a[i]; if (i >= len) sum -= a[i - len]; if (sum >= target) return true; }
        return false;
    };
    while (lo < hi) { int mid = (lo + hi) / 2; if (works(mid)) hi = mid; else lo = mid + 1; }
    return lo > n ? 0 : lo;
}
`,
    wrongIs: 'looks for a sum equal to the target, not at least the target',
    wrong: `function minSubArrayLen(target, nums) {
  let l = 0, sum = 0, best = Infinity;
  for (let r = 0; r < nums.length; r += 1) { sum += nums[r]; while (sum > target) { sum -= nums[l]; l += 1; } if (sum === target) best = Math.min(best, r - l + 1); }
  return best === Infinity ? 0 : best;
}`,
    slowIs: 'adds up from every start',
    slow: {
      javascript: `function minSubArrayLen(target, a) {
  let best = Infinity;
  for (let i = 0; i < a.length; i += 1) { let sum = 0; for (let j = i; j < a.length; j += 1) { sum += a[j]; if (sum >= target) { best = Math.min(best, j - i + 1); break; } } }
  return best === Infinity ? 0 : best;
}`,
      python: `
def min_sub_array_len(target, a):
    best = len(a) + 1
    for i in range(len(a)):
        total = 0
        for j in range(i, len(a)):
            total += a[j]
            if total >= target:
                best = min(best, j - i + 1)
                break
    return best if best <= len(a) else 0
`,
      cpp: `
int minSubArrayLen(int target, vector<int>& a) {
    int n = a.size(), best = n + 1;
    for (int i = 0; i < n; ++i) { int sum = 0; for (int j = i; j < n; ++j) { sum += a[j]; if (sum >= target) { best = min(best, j - i + 1); break; } } }
    return best > n ? 0 : best;
}
`,
    },
  },

  'Permutation in String': {
    random: (next) => [text(next, 1, 4, 'abc'), text(next, 0, 9, 'abc')],
    python: `
from collections import Counter

def check_inclusion(s1, s2):
    need, have, k = Counter(s1), Counter(), len(s1)
    for i, ch in enumerate(s2):
        have[ch] += 1
        if i >= k:
            have[s2[i - k]] -= 1
            if have[s2[i - k]] == 0:
                del have[s2[i - k]]
        if have == need:
            return True
    return False
`,
    cpp: `
bool checkInclusion(string s1, string s2) {
    int left[128] = {}, l = 0;
    for (char c : s1) ++left[(int)c];
    for (int r = 0; r < (int)s2.size(); ++r) {
        --left[(int)s2[r]];
        while (left[(int)s2[r]] < 0) ++left[(int)s2[l++]];
        if (r - l + 1 == (int)s1.size()) return true;
    }
    return false;
}
`,
    wrongIs: 'compares which letters appear, not how many times',
    wrong: `function checkInclusion(s1, s2) {
  const key = (s) => [...new Set(s)].sort().join('');
  for (let i = 0; i + s1.length <= s2.length; i += 1) if (key(s2.slice(i, i + s1.length)) === key(s1)) return true;
  return false;
}`,
    slowIs: 'counts the letters of every window again',
    slow: {
      javascript: `function checkInclusion(p, s) {
  const count = (t, from, to) => { const c = new Array(26).fill(0); for (let i = from; i < to; i += 1) c[t.charCodeAt(i) - 97] += 1; return c; };
  const need = count(p, 0, p.length);
  for (let i = 0; i + p.length <= s.length; i += 1) if (count(s, i, i + p.length).every((x, j) => x === need[j])) return true;
  return false;
}`,
      python: `
def check_inclusion(p, s):
    need = sorted(p)
    return any(sorted(s[i:i + len(p)]) == need for i in range(len(s) - len(p) + 1))
`,
      cpp: `
bool checkInclusion(string p, string s) {
    vector<int> need(26); for (char c : p) ++need[c - 'a'];
    for (int i = 0; i + (int)p.size() <= (int)s.size(); ++i) { vector<int> have(26); for (int j = 0; j < (int)p.size(); ++j) ++have[s[i + j] - 'a']; if (have == need) return true; }
    return false;
}
`,
    },
  },

  'Find All Anagrams in a String': {
    random: (next) => [text(next, 0, 10, 'abc'), text(next, 1, 3, 'abc')],
    python: `
from collections import Counter

def find_anagrams(s, p):
    diff, k, found = Counter(p), len(p), []
    for i, ch in enumerate(s):
        diff[ch] -= 1
        if diff[ch] == 0:
            del diff[ch]
        if i >= k:
            out = s[i - k]
            diff[out] += 1
            if diff[out] == 0:
                del diff[out]
        if i >= k - 1 and not diff:
            found.append(i - k + 1)
    return found
`,
    // Returns the matches from last to first: any order must be accepted.
    cpp: `
vector<int> findAnagrams(string s, string p) {
    int left[128] = {}, l = 0;
    for (char c : p) ++left[(int)c];
    vector<int> found;
    for (int r = 0; r < (int)s.size(); ++r) {
        --left[(int)s[r]];
        while (left[(int)s[r]] < 0) ++left[(int)s[l++]];
        if (r - l + 1 == (int)p.size()) found.push_back(l);
    }
    reverse(found.begin(), found.end());
    return found;
}
`,
    wrongIs: 'skips past each match, so it misses overlapping ones',
    wrong: `function findAnagrams(s, p) {
  const key = (t) => [...t].sort().join(''); const found = [];
  for (let i = 0; i + p.length <= s.length;) { if (key(s.slice(i, i + p.length)) === key(p)) { found.push(i); i += p.length; } else i += 1; }
  return found;
}`,
    slowIs: 'counts the letters of every window again',
    slow: {
      javascript: `function findAnagrams(s, p) {
  const count = (t, from, to) => { const c = new Array(26).fill(0); for (let i = from; i < to; i += 1) c[t.charCodeAt(i) - 97] += 1; return c; };
  const need = count(p, 0, p.length), found = [];
  for (let i = 0; i + p.length <= s.length; i += 1) if (count(s, i, i + p.length).every((x, j) => x === need[j])) found.push(i);
  return found;
}`,
      python: `
def find_anagrams(s, p):
    need = sorted(p)
    return [i for i in range(len(s) - len(p) + 1) if sorted(s[i:i + len(p)]) == need]
`,
      cpp: `
vector<int> findAnagrams(string s, string p) {
    vector<int> need(26), found; for (char c : p) ++need[c - 'a'];
    for (int i = 0; i + (int)p.size() <= (int)s.size(); ++i) { vector<int> have(26); for (int j = 0; j < (int)p.size(); ++j) ++have[s[i + j] - 'a']; if (have == need) found.push_back(i); }
    return found;
}
`,
    },
  },

  'Minimum Window Substring': {
    random: (next) => [text(next, 1, 10, 'abcA'), text(next, 1, 3, 'abcA')],
    answers: ([s, t], best) => {
      if (best === '') return [''];
      const need = {};
      for (const c of t) need[c] = (need[c] || 0) + 1;
      return sameLength(s, best, (w) => Object.entries(need).every(([c, n]) => w.split(c).length - 1 >= n));
    },
    python: `
from collections import Counter

def min_window(s, t):
    need = Counter(t)
    useful = [(i, ch) for i, ch in enumerate(s) if ch in need]
    have, met, l, best = Counter(), 0, 0, None
    for r, ch in useful:
        have[ch] += 1
        met += have[ch] == need[ch]
        while met == len(need):
            start, first = useful[l]
            if best is None or r - start < best[1] - best[0]:
                best = (start, r)
            met -= have[first] == need[first]
            have[first] -= 1
            l += 1
    return "" if best is None else s[best[0]:best[1] + 1]
`,
    cpp: `
string minWindow(string s, string t) {
    // For each letter keep the positions that are still needed; the window starts at the oldest one.
    unordered_map<char, int> need;
    for (char c : t) ++need[c];
    unordered_map<char, deque<int>> kept;
    set<int> positions;
    int from = -1, size = INT_MAX;
    for (int r = 0; r < (int)s.size(); ++r) {
        auto it = need.find(s[r]);
        if (it == need.end()) continue;
        auto& q = kept[s[r]];
        q.push_back(r);
        positions.insert(r);
        if ((int)q.size() > it->second) { positions.erase(q.front()); q.pop_front(); }
        if (positions.size() == t.size() && r - *positions.begin() + 1 < size) { from = *positions.begin(); size = r - from + 1; }
    }
    return from < 0 ? "" : s.substr(from, size);
}
`,
    wrongIs: 'ignores letters that appear twice in t',
    wrong: `function minWindow(s, t) {
  const need = [...new Set(t)]; let best = '';
  for (let i = 0; i < s.length; i += 1) for (let j = i + 1; j <= s.length; j += 1) { const w = s.slice(i, j); if (need.every((c) => w.includes(c))) { if (!best || w.length < best.length) best = w; break; } }
  return best;
}`,
    slowIs: 'extends a window from every start',
    slow: {
      javascript: `function minWindow(s, t) {
  let from = 0, size = Infinity;
  for (let i = 0; i < s.length; i += 1) {
    const need = new Array(128).fill(0); for (const c of t) need[c.charCodeAt(0)] += 1;
    let missing = t.length;
    for (let j = i; j < s.length; j += 1) { const c = s.charCodeAt(j); if (need[c] > 0) missing -= 1; need[c] -= 1; if (missing === 0) { if (j - i + 1 < size) { size = j - i + 1; from = i; } break; } }
  }
  return size === Infinity ? '' : s.slice(from, from + size);
}`,
      python: `
from collections import Counter

def min_window(s, t):
    best = ""
    for i in range(len(s)):
        need, missing = Counter(t), len(t)
        for j in range(i, len(s)):
            if need[s[j]] > 0:
                missing -= 1
            need[s[j]] -= 1
            if missing == 0:
                if not best or j - i + 1 < len(best):
                    best = s[i:j + 1]
                break
    return best
`,
      cpp: `
string minWindow(string s, string t) {
    int n = s.size(), from = 0, size = INT_MAX;
    for (int i = 0; i < n; ++i) {
        int need[128] = {}, missing = t.size(); for (char c : t) ++need[(int)c];
        for (int j = i; j < n; ++j) if (need[(int)s[j]]-- > 0 && --missing == 0) { if (j - i + 1 < size) { size = j - i + 1; from = i; } break; }
    }
    return size == INT_MAX ? "" : s.substr(from, size);
}
`,
    },
  },

  'Sliding Window Maximum': {
    random: (next) => { const a = ints(next, 1, 9, -6, 6); return [a, one(next, 1, a.length)]; },
    python: `
import heapq

def max_sliding_window(nums, k):
    heap, out = [], []
    for i, x in enumerate(nums):
        heapq.heappush(heap, (-x, i))
        while heap[0][1] <= i - k:
            heapq.heappop(heap)
        if i >= k - 1:
            out.append(-heap[0][0])
    return out
`,
    cpp: `
vector<int> maxSlidingWindow(vector<int>& nums, int k) {
    deque<int> q;
    vector<int> out;
    for (int i = 0; i < (int)nums.size(); ++i) {
        while (!q.empty() && nums[q.back()] <= nums[i]) q.pop_back();
        q.push_back(i);
        if (q.front() <= i - k) q.pop_front();
        if (i >= k - 1) out.push_back(nums[q.front()]);
    }
    return out;
}
`,
    wrongIs: 'keeps a maximum that has already left the window',
    wrong: `function maxSlidingWindow(nums, k) {
  let max = -Infinity; const out = [];
  nums.forEach((x, i) => { max = Math.max(max, x); if (i >= k - 1) out.push(max); });
  return out;
}`,
    slowIs: 'searches every window from the beginning',
    slow: {
      javascript: `function maxSlidingWindow(a, k) {
  const out = [];
  for (let i = 0; i + k <= a.length; i += 1) { let max = a[i]; for (let j = i + 1; j < i + k; j += 1) if (a[j] > max) max = a[j]; out.push(max); }
  return out;
}`,
      python: `
def max_sliding_window(nums, k):
    return [max(nums[i:i + k]) for i in range(len(nums) - k + 1)]
`,
      cpp: `
vector<int> maxSlidingWindow(vector<int>& a, int k) {
    vector<int> out;
    for (int i = 0; i + k <= (int)a.size(); ++i) { int best = a[i]; for (int j = i + 1; j < i + k; ++j) best = max(best, a[j]); out.push_back(best); }
    return out;
}
`,
    },
  },

  'Longest Common Prefix': {
    random: (next) => { const start = text(next, 0, 3, 'ab'); return [Array.from({ length: one(next, 1, 4) }, () => start + text(next, 0, 3, 'ab'))]; },
    python: `
def longest_common_prefix(strs):
    low, high = min(strs), max(strs)
    for i, ch in enumerate(low):
        if ch != high[i]:
            return low[:i]
    return low
`,
    cpp: `
string longestCommonPrefix(vector<string>& strs) {
    string prefix = strs[0];
    for (auto& s : strs) while (s.compare(0, prefix.size(), prefix) != 0) prefix.pop_back();
    return prefix;
}
`,
    wrongIs: 'compares only the first and last string',
    wrong: `function longestCommonPrefix(strs) {
  const a = strs[0], b = strs[strs.length - 1]; let n = 0;
  while (n < a.length && a[n] === b[n]) n += 1;
  return a.slice(0, n);
}`,
    noSlow: 'even the simplest method reads each letter only a few times',
  },

  'Roman to Integer': {
    random: (next) => [roman(one(next, 1, 3999))],
    python: `
def roman_to_int(s):
    for pair, plain in (("IV", "IIII"), ("IX", "VIIII"), ("XL", "XXXX"), ("XC", "LXXXX"), ("CD", "CCCC"), ("CM", "DCCCC")):
        s = s.replace(pair, plain)
    return sum({"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}[ch] for ch in s)
`,
    cpp: `
int romanToInt(string s) {
    unordered_map<char, int> v{{'I', 1}, {'V', 5}, {'X', 10}, {'L', 50}, {'C', 100}, {'D', 500}, {'M', 1000}};
    int total = 0;
    for (size_t i = 0; i < s.size(); ++i) total += i + 1 < s.size() && v[s[i]] < v[s[i + 1]] ? -v[s[i]] : v[s[i]];
    return total;
}
`,
    wrongIs: 'always adds, and never subtracts',
    wrong: `function romanToInt(s) {
  const value = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  return [...s].reduce((sum, c) => sum + value[c], 0);
}`,
    noSlow: 'the longest valid numeral has only 15 letters',
  },

  'Longest Palindromic Substring': {
    random: (next) => [text(next, 1, 9, 'abc')],
    answers: ([s], best) => sameLength(s, best, (w) => w === [...w].reverse().join('')),
    // The usual table, which needs the most time and memory of the accepted methods.
    python: `
def longest_palindrome(s):
    n = len(s)
    table = [[False] * n for _ in range(n)]
    start, size = 0, 0
    for i in range(n - 1, -1, -1):
        for j in range(i, n):
            if s[i] == s[j] and (j - i < 2 or table[i + 1][j - 1]):
                table[i][j] = True
                if j - i + 1 > size:
                    start, size = i, j - i + 1
    return s[start:start + size]
`,
    cpp: `
string longestPalindrome(string s) {
    string t = "^#";
    for (char c : s) { t += c; t += '#'; }
    t += '$';
    vector<int> reach(t.size());
    int mid = 0, right = 0, best = 0;
    for (int i = 1; i + 1 < (int)t.size(); ++i) {
        if (i < right) reach[i] = min(right - i, reach[2 * mid - i]);
        while (t[i + reach[i] + 1] == t[i - reach[i] - 1]) ++reach[i];
        if (i + reach[i] > right) { mid = i; right = i + reach[i]; }
        if (reach[i] > reach[best]) best = i;
    }
    return s.substr((best - reach[best] - 1) / 2, reach[best]);
}
`,
    wrongIs: 'misses palindromes of even length',
    wrong: `function longestPalindrome(s) {
  let best = '';
  for (let i = 0; i < s.length; i += 1) { let k = 0; while (i - k - 1 >= 0 && i + k + 1 < s.length && s[i - k - 1] === s[i + k + 1]) k += 1; if (2 * k + 1 > best.length) best = s.slice(i - k, i + k + 1); }
  return best;
}`,
    slowIs: 'checks every substring',
    // A bigger input would stop this everywhere, but would also stop the usual table method in Python.
    // A fast browser also finishes it in JavaScript.
    slowPasses: ['cpp'],
    slow: {
      javascript: `function longestPalindrome(s) {
  let best = '';
  for (let i = 0; i < s.length; i += 1) for (let j = i + 1; j <= s.length; j += 1) { const w = s.slice(i, j); if (w === w.split('').reverse().join('') && w.length > best.length) best = w; }
  return best;
}`,
      python: `
def longest_palindrome(s):
    best = ""
    for i in range(len(s)):
        for j in range(i + 1, len(s) + 1):
            w = s[i:j]
            if all(w[k] == w[-1 - k] for k in range(len(w) // 2)) and len(w) > len(best):
                best = w
    return best
`,
      cpp: `
string longestPalindrome(string s) {
    string best; int n = s.size();
    for (int i = 0; i < n; ++i) for (int j = i; j < n; ++j) { int l = i, r = j; while (l < r && s[l] == s[r]) { ++l; --r; } if (l >= r && j - i + 1 > (int)best.size()) best = s.substr(i, j - i + 1); }
    return best;
}
`,
    },
  },

  'Search Insert Position': {
    random: (next) => [unique(sorted(ints(next, 1, 9, -9, 9))), one(next, -11, 11)],
    python: `
from bisect import bisect_left

def search_insert(nums, target):
    return bisect_left(nums, target)
`,
    cpp: `
int searchInsert(vector<int>& nums, int target) {
    int i = 0;
    while (i < (int)nums.size() && nums[i] < target) ++i;
    return i;
}
`,
    wrongIs: 'never returns the position after the last number',
    wrong: `function searchInsert(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (nums[m] < target) lo = m + 1; else hi = m; }
  return lo;
}`,
    noSlow: 'one pass over any input the site can load takes milliseconds',
  },

  'Find First and Last Position of Element in Sorted Array': {
    random: (next) => [sorted(ints(next, 0, 9, 0, 5)), one(next, -1, 6)],
    python: `
def search_range(nums, target):
    if target not in nums:
        return [-1, -1]
    first = nums.index(target)
    return [first, first + nums.count(target) - 1]
`,
    cpp: `
vector<int> searchRange(vector<int>& nums, int target) {
    auto [a, b] = equal_range(nums.begin(), nums.end(), target);
    if (a == b) return {-1, -1};
    return {int(a - nums.begin()), int(b - nums.begin()) - 1};
}
`,
    wrongIs: 'returns the first position that binary search finds, twice',
    wrong: `function searchRange(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (nums[m] === target) return [m, m]; if (nums[m] < target) lo = m + 1; else hi = m - 1; }
  return [-1, -1];
}`,
    noSlow: 'one pass over any input the site can load takes milliseconds',
  },

  'Search a 2D Matrix': {
    random: (next) => { const w = one(next, 1, 3); const h = one(next, 1, 3); let x = 0; return [Array.from({ length: h }, () => Array.from({ length: w }, () => { x += one(next, 1, 3); return x; })), one(next, 0, 20)]; },
    python: `
def search_matrix(matrix, target):
    row, col = 0, len(matrix[0]) - 1
    while row < len(matrix) and col >= 0:
        if matrix[row][col] == target:
            return True
        if matrix[row][col] < target:
            row += 1
        else:
            col -= 1
    return False
`,
    cpp: `
bool searchMatrix(vector<vector<int>>& matrix, int target) {
    for (auto& row : matrix) if (row.back() >= target) return binary_search(row.begin(), row.end(), target);
    return false;
}
`,
    wrongIs: 'picks the wrong row when the target is first in its row',
    wrong: `function searchMatrix(matrix, target) {
  let row = 0;
  while (row + 1 < matrix.length && matrix[row + 1][0] < target) row += 1;
  return matrix[row].includes(target);
}`,
    noSlow: 'one pass over any input the site can load takes milliseconds',
  },
};
