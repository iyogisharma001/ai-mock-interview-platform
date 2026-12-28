// Solutions that prove the batch 1 test suites (see solutions.check.mjs). For each problem:
//   python, cpp  correct, and written with a different method from the reference where there is one
//   wrong        a common mistake, in JavaScript: its suite must reject it
//   slow         correct but too slow, in all three languages
//   random       makes small random arguments, on which every correct solution must agree
const ints = (next, max, lo, hi) => Array.from({ length: Math.floor(next() * (max + 1)) }, () => lo + Math.floor(next() * (hi - lo + 1)));
const letters = (next, max, abc) => ints(next, max, 0, abc.length - 1).map((i) => abc[i]).join('');
const one = (next, lo, hi) => lo + Math.floor(next() * (hi - lo + 1));

export const SOLUTIONS = {
  'Max Consecutive Ones III': {
    random: (next) => [ints(next, 12, 0, 1), one(next, 0, 4)],
    python: `
def longest_ones(nums, k):
    zeros = [-1] + [i for i, x in enumerate(nums) if x == 0] + [len(nums)]
    if len(zeros) - 2 <= k:
        return len(nums)
    return max(zeros[i + k + 1] - zeros[i] - 1 for i in range(len(zeros) - k - 1))
`,
    cpp: `
int longestOnes(vector<int>& nums, int k) {
    int l = 0, r = 0;
    for (; r < (int)nums.size(); ++r) {
        if (nums[r] == 0) --k;
        if (k < 0 && nums[l++] == 0) ++k;
    }
    return r - l;
}
`,
    wrongIs: 'starts again from zero after k flips',
    wrong: `function longestOnes(nums, k) {
  let run = 0, left = k, best = 0;
  for (const x of nums) {
    if (x === 0 && left === 0) { run = 0; left = k; } else { if (x === 0) left -= 1; run += 1; }
    best = Math.max(best, run);
  }
  return best;
}`,
    slowIs: 'extends a run from every start',
    slow: {
      javascript: `function longestOnes(nums, k) {
  let best = 0;
  for (let i = 0; i < nums.length; i += 1) {
    let zeros = 0;
    for (let j = i; j < nums.length; j += 1) { if (nums[j] === 0) zeros += 1; if (zeros > k) break; if (j - i + 1 > best) best = j - i + 1; }
  }
  return best;
}`,
      python: `
def longest_ones(nums, k):
    best = 0
    for i in range(len(nums)):
        zeros = 0
        for j in range(i, len(nums)):
            zeros += nums[j] == 0
            if zeros > k:
                break
            best = max(best, j - i + 1)
    return best
`,
      cpp: `
int longestOnes(vector<int>& nums, int k) {
    int best = 0, n = nums.size();
    for (int i = 0; i < n; ++i) {
        int zeros = 0;
        for (int j = i; j < n; ++j) { if (nums[j] == 0) ++zeros; if (zeros > k) break; best = max(best, j - i + 1); }
    }
    return best;
}
`,
    },
  },

  'Number of Substrings Containing All Three Characters': {
    random: (next) => [letters(next, 14, 'abc')],
    python: `
def number_of_substrings(s):
    last = {"a": -1, "b": -1, "c": -1}
    total = 0
    for i, ch in enumerate(s):
        last[ch] = i
        total += 1 + min(last.values())
    return total
`,
    cpp: `
int numberOfSubstrings(string s) {
    int last[3] = {-1, -1, -1}, total = 0;
    for (int i = 0; i < (int)s.size(); ++i) { last[s[i] - 'a'] = i; total += 1 + min({last[0], last[1], last[2]}); }
    return total;
}
`,
    wrongIs: 'counts one substring for each end, not every start',
    wrong: `function numberOfSubstrings(s) {
  const last = { a: -1, b: -1, c: -1 };
  let total = 0;
  for (let i = 0; i < s.length; i += 1) { last[s[i]] = i; if (Math.min(last.a, last.b, last.c) >= 0) total += 1; }
  return total;
}`,
    slowIs: 'extends a substring from every start',
    slow: {
      javascript: `function numberOfSubstrings(s) {
  let total = 0;
  for (let i = 0; i < s.length; i += 1) {
    let a = false, b = false, c = false;
    for (let j = i; j < s.length; j += 1) { if (s[j] === 'a') a = true; else if (s[j] === 'b') b = true; else c = true; if (a && b && c) total += 1; }
  }
  return total;
}`,
      python: `
def number_of_substrings(s):
    total = 0
    for i in range(len(s)):
        seen = set()
        for j in range(i, len(s)):
            seen.add(s[j])
            total += len(seen) == 3
    return total
`,
      cpp: `
int numberOfSubstrings(string s) {
    int total = 0, n = s.size();
    for (int i = 0; i < n; ++i) {
        bool a = false, b = false, c = false;
        for (int j = i; j < n; ++j) { if (s[j] == 'a') a = true; else if (s[j] == 'b') b = true; else c = true; if (a && b && c) ++total; }
    }
    return total;
}
`,
    },
  },

  'Meeting Rooms II': {
    random: (next) => [ints(next, 9, 0, 12).map((s) => [s, s + one(next, 1, 6)])],
    python: `
import heapq

def min_meeting_rooms(intervals):
    ends = []
    for start, end in sorted(intervals):
        if ends and ends[0] <= start:
            heapq.heapreplace(ends, end)
        else:
            heapq.heappush(ends, end)
    return len(ends)
`,
    cpp: `
int minMeetingRooms(vector<vector<int>>& intervals) {
    map<int, int> change;
    for (auto& x : intervals) { ++change[x[0]]; --change[x[1]]; }
    int now = 0, best = 0;
    for (auto& [time, delta] : change) best = max(best, now += delta);
    return best;
}
`,
    wrongIs: 'needs a new room when one meeting starts as another ends',
    wrong: `function minMeetingRooms(intervals) {
  const starts = intervals.map((x) => x[0]).sort((a, b) => a - b), ends = intervals.map((x) => x[1]).sort((a, b) => a - b);
  let done = 0, best = 0;
  starts.forEach((s, i) => { while (ends[done] < s) done += 1; best = Math.max(best, i + 1 - done); });
  return best;
}`,
    slowIs: 'compares every pair of meetings',
    slow: {
      javascript: `function minMeetingRooms(list) {
  let best = 0;
  for (const [s] of list) { let n = 0; for (let j = 0; j < list.length; j += 1) if (list[j][0] <= s && s < list[j][1]) n += 1; best = Math.max(best, n); }
  return best;
}`,
      python: `
def min_meeting_rooms(intervals):
    best = 0
    for s, _ in intervals:
        best = max(best, sum(1 for a, b in intervals if a <= s < b))
    return best
`,
      cpp: `
int minMeetingRooms(vector<vector<int>>& list) {
    int best = 0;
    for (auto& x : list) { int n = 0; for (auto& y : list) if (y[0] <= x[0] && x[0] < y[1]) ++n; best = max(best, n); }
    return best;
}
`,
    },
  },

  'Partition Labels': {
    random: (next) => [`${letters(next, 6, 'abc')}${letters(next, 6, 'cdef')}g`],
    python: `
def partition_labels(s):
    spans = {}
    for i, ch in enumerate(s):
        spans.setdefault(ch, [i, i])[1] = i
    merged = []
    for first, last in sorted(spans.values()):
        if merged and first <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], last)
        else:
            merged.append([first, last])
    return [last - first + 1 for first, last in merged]
`,
    cpp: `
vector<int> partitionLabels(string s) {
    unordered_map<char, int> left;
    for (char c : s) ++left[c];
    vector<int> parts;
    unordered_set<char> open;
    int size = 0;
    for (char c : s) { ++size; open.insert(c); if (--left[c] == 0) open.erase(c); if (open.empty()) { parts.push_back(size); size = 0; } }
    return parts;
}
`,
    wrongIs: 'looks only at the first letter of each part',
    wrong: `function partitionLabels(s) {
  const parts = [];
  for (let i = 0; i < s.length;) { const end = s.lastIndexOf(s[i]); parts.push(end - i + 1); i = end + 1; }
  return parts;
}`,
    slowIs: 'searches the rest of the string for every letter',
    slow: {
      javascript: `function partitionLabels(s) {
  const parts = []; let start = 0, end = 0;
  for (let i = 0; i < s.length; i += 1) {
    for (let j = i; j < s.length; j += 1) if (s[j] === s[i] && j > end) end = j;
    if (i === end) { parts.push(i - start + 1); start = i + 1; end = i + 1; }
  }
  return parts;
}`,
      python: `
def partition_labels(s):
    parts, start, end = [], 0, 0
    for i in range(len(s)):
        for j in range(i, len(s)):
            if s[j] == s[i] and j > end:
                end = j
        if i == end:
            parts.append(i - start + 1)
            start = end = i + 1
    return parts
`,
      cpp: `
vector<int> partitionLabels(string s) {
    vector<int> parts; int start = 0, end = 0, n = s.size();
    for (int i = 0; i < n; ++i) {
        for (int j = i; j < n; ++j) if (s[j] == s[i] && j > end) end = j;
        if (i == end) { parts.push_back(i - start + 1); start = end = i + 1; }
    }
    return parts;
}
`,
    },
  },

  'Merge Sort an Array': {
    random: (next) => [ints(next, 12, -30, 30)],
    python: `
import heapq

def merge_sort(nums):
    heap = list(nums)
    heapq.heapify(heap)
    return [heapq.heappop(heap) for _ in range(len(heap))]
`,
    cpp: `
void sortRange(vector<int>& a, vector<int>& tmp, int lo, int hi) {
    if (hi - lo < 2) return;
    int mid = (lo + hi) / 2;
    sortRange(a, tmp, lo, mid);
    sortRange(a, tmp, mid, hi);
    merge(a.begin() + lo, a.begin() + mid, a.begin() + mid, a.begin() + hi, tmp.begin() + lo);
    copy(tmp.begin() + lo, tmp.begin() + hi, a.begin() + lo);
}
vector<int> mergeSort(vector<int>& nums) {
    vector<int> tmp(nums.size());
    sortRange(nums, tmp, 0, nums.size());
    return nums;
}
`,
    wrongIs: 'uses sort() without a comparator, which sorts as text',
    wrong: 'function mergeSort(nums) { return nums.sort(); }',
    slowIs: 'bubble sort',
    slow: {
      javascript: `function mergeSort(a) {
  for (let end = a.length - 1; end > 0; end -= 1) for (let i = 0; i < end; i += 1) if (a[i] > a[i + 1]) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; }
  return a;
}`,
      python: `
def merge_sort(a):
    for end in range(len(a) - 1, 0, -1):
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
    return a
`,
      cpp: `
vector<int> mergeSort(vector<int>& a) {
    for (int end = (int)a.size() - 1; end > 0; --end) for (int i = 0; i < end; ++i) if (a[i] > a[i + 1]) swap(a[i], a[i + 1]);
    return a;
}
`,
    },
  },

  'Largest Perimeter Triangle': {
    random: (next) => [[...ints(next, 5, 1, 25), one(next, 1, 25), one(next, 1, 25), one(next, 1, 60)]],
    python: `
import heapq

def largest_perimeter(nums):
    heap = [-x for x in nums]
    heapq.heapify(heap)
    a, b = -heapq.heappop(heap), -heapq.heappop(heap)
    while heap:
        c = -heapq.heappop(heap)
        if b + c > a:
            return a + b + c
        a, b = b, c
    return 0
`,
    cpp: `
int largestPerimeter(vector<int>& nums) {
    sort(nums.begin(), nums.end());
    for (int i = (int)nums.size() - 1; i >= 2; --i) if (nums[i - 2] + nums[i - 1] > nums[i]) return nums[i - 2] + nums[i - 1] + nums[i];
    return 0;
}
`,
    wrongIs: 'tries only the three longest sides',
    wrong: `function largestPerimeter(nums) {
  const [a, b, c] = nums.sort((x, y) => y - x);
  return b + c > a ? a + b + c : 0;
}`,
    slowIs: 'tries every group of three',
    slow: {
      javascript: `function largestPerimeter(a) {
  let best = 0; const n = a.length;
  for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) for (let k = j + 1; k < n; k += 1) {
    const x = a[i], y = a[j], z = a[k];
    if (x + y > z && y + z > x && x + z > y && x + y + z > best) best = x + y + z;
  }
  return best;
}`,
      python: `
from itertools import combinations

def largest_perimeter(nums):
    return max((x + y + z for x, y, z in combinations(nums, 3) if x + y > z and y + z > x and x + z > y), default=0)
`,
      cpp: `
int largestPerimeter(vector<int>& a) {
    int best = 0, n = a.size();
    for (int i = 0; i < n; ++i) for (int j = i + 1; j < n; ++j) for (int k = j + 1; k < n; ++k) {
        int x = a[i], y = a[j], z = a[k];
        if (x + y > z && y + z > x && x + z > y) best = max(best, x + y + z);
    }
    return best;
}
`,
    },
  },

  'Assign Cookies': {
    random: (next) => [ints(next, 8, 1, 9), ints(next, 8, 1, 9)],
    python: `
def find_content_children(greed, sizes):
    cookies = sorted(sizes)
    content = 0
    for g in sorted(greed, reverse=True):
        if cookies and cookies[-1] >= g:
            cookies.pop()
            content += 1
    return content
`,
    cpp: `
int findContentChildren(vector<int>& greed, vector<int>& sizes) {
    multiset<int> cookies(sizes.begin(), sizes.end());
    int content = 0;
    sort(greed.begin(), greed.end());
    for (int g : greed) { auto it = cookies.lower_bound(g); if (it == cookies.end()) break; cookies.erase(it); ++content; }
    return content;
}
`,
    wrongIs: 'forgets to sort',
    wrong: `function findContentChildren(greed, sizes) {
  let child = 0;
  for (const s of sizes) if (child < greed.length && greed[child] <= s) child += 1;
  return child;
}`,
    slowIs: 'looks through every cookie for each child',
    slow: {
      javascript: `function findContentChildren(greed, sizes) {
  greed.sort((a, b) => a - b); let content = 0;
  for (const g of greed) {
    let pick = -1;
    for (let j = 0; j < sizes.length; j += 1) if (sizes[j] >= g && (pick < 0 || sizes[j] < sizes[pick])) pick = j;
    if (pick >= 0) { sizes[pick] = 0; content += 1; }
  }
  return content;
}`,
      python: `
def find_content_children(greed, sizes):
    content = 0
    for g in sorted(greed):
        pick = -1
        for j, s in enumerate(sizes):
            if s >= g and (pick < 0 or s < sizes[pick]):
                pick = j
        if pick >= 0:
            sizes[pick] = 0
            content += 1
    return content
`,
      cpp: `
int findContentChildren(vector<int>& greed, vector<int>& sizes) {
    sort(greed.begin(), greed.end()); int content = 0, n = sizes.size();
    for (int g : greed) {
        int pick = -1;
        for (int j = 0; j < n; ++j) if (sizes[j] >= g && (pick < 0 || sizes[j] < sizes[pick])) pick = j;
        if (pick >= 0) { sizes[pick] = 0; ++content; }
    }
    return content;
}
`,
    },
  },

  Candy: {
    random: (next) => [[...ints(next, 9, 0, 5), one(next, 0, 5)]],
    python: `
def candy(ratings):
    total, up, down, peak = 1, 0, 0, 0
    for i in range(1, len(ratings)):
        if ratings[i] > ratings[i - 1]:
            up, down = up + 1, 0
            peak = up
            total += 1 + up
        elif ratings[i] == ratings[i - 1]:
            up = down = peak = 0
            total += 1
        else:
            up, down = 0, down + 1
            total += 1 + down - (1 if peak >= down else 0)
    return total
`,
    cpp: `
int candy(vector<int>& r) {
    int n = r.size(), total = 0;
    vector<int> order(n), c(n, 1);
    iota(order.begin(), order.end(), 0);
    sort(order.begin(), order.end(), [&](int a, int b) { return r[a] < r[b]; });
    for (int i : order) {
        if (i > 0 && r[i] > r[i - 1]) c[i] = max(c[i], c[i - 1] + 1);
        if (i + 1 < n && r[i] > r[i + 1]) c[i] = max(c[i], c[i + 1] + 1);
        total += c[i];
    }
    return total;
}
`,
    wrongIs: 'compares only with the left neighbour',
    wrong: `function candy(r) {
  let total = 0, c = 0;
  r.forEach((x, i) => { c = i && x > r[i - 1] ? c + 1 : 1; total += c; });
  return total;
}`,
    slowIs: 'repeats the whole line until nothing changes',
    slow: {
      javascript: `function candy(r) {
  const c = r.map(() => 1); let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < r.length; i += 1) {
      if (i > 0 && r[i] > r[i - 1] && c[i] <= c[i - 1]) { c[i] = c[i - 1] + 1; changed = true; }
      if (i + 1 < r.length && r[i] > r[i + 1] && c[i] <= c[i + 1]) { c[i] = c[i + 1] + 1; changed = true; }
    }
  }
  return c.reduce((a, b) => a + b, 0);
}`,
      python: `
def candy(r):
    c, changed = [1] * len(r), True
    while changed:
        changed = False
        for i in range(len(r)):
            if i > 0 and r[i] > r[i - 1] and c[i] <= c[i - 1]:
                c[i], changed = c[i - 1] + 1, True
            if i + 1 < len(r) and r[i] > r[i + 1] and c[i] <= c[i + 1]:
                c[i], changed = c[i + 1] + 1, True
    return sum(c)
`,
      cpp: `
int candy(vector<int>& r) {
    int n = r.size(); vector<int> c(n, 1); bool changed = true;
    while (changed) {
        changed = false;
        for (int i = 0; i < n; ++i) {
            if (i > 0 && r[i] > r[i - 1] && c[i] <= c[i - 1]) { c[i] = c[i - 1] + 1; changed = true; }
            if (i + 1 < n && r[i] > r[i + 1] && c[i] <= c[i + 1]) { c[i] = c[i + 1] + 1; changed = true; }
        }
    }
    return accumulate(c.begin(), c.end(), 0);
}
`,
    },
  },

  'Count Primes': {
    random: (next) => [one(next, 0, 400)],
    // An ordinary sieve with plain loops, so that the large input is fair to a normal Python answer.
    python: `
def count_primes(n):
    prime = [True] * n
    count = 0
    for i in range(2, n):
        if prime[i]:
            count += 1
            for j in range(i * i, n, i):
                prime[j] = False
    return count
`,
    cpp: `
int countPrimes(int n) {
    vector<int> primes; vector<bool> composite(max(n, 2));
    for (int i = 2; i < n; ++i) {
        if (!composite[i]) primes.push_back(i);
        for (int p : primes) { if ((long long)i * p >= n) break; composite[i * p] = true; if (i % p == 0) break; }
    }
    return primes.size();
}
`,
    wrongIs: 'includes n itself',
    wrong: `function countPrimes(n) {
  const composite = []; let count = 0;
  for (let i = 2; i <= n; i += 1) { if (composite[i]) continue; count += 1; for (let j = i * i; j <= n; j += i) composite[j] = true; }
  return count;
}`,
    slowIs: 'divides each number by every smaller one',
    slow: {
      javascript: `function countPrimes(n) {
  let count = 0;
  for (let i = 2; i < n; i += 1) { let prime = true; for (let d = 2; d < i; d += 1) if (i % d === 0) { prime = false; break; } if (prime) count += 1; }
  return count;
}`,
      python: `
def count_primes(n):
    return sum(all(i % d for d in range(2, i)) for i in range(2, n))
`,
      cpp: `
int countPrimes(int n) {
    int count = 0;
    for (int i = 2; i < n; ++i) { bool prime = true; for (int d = 2; d < i; ++d) if (i % d == 0) { prime = false; break; } count += prime; }
    return count;
}
`,
    },
  },

  'Modular Exponentiation': {
    random: (next) => [one(next, 0, 50), one(next, 0, 40), one(next, 1, 60)],
    python: `
def mod_pow(a, b, m):
    return pow(a, b, m)
`,
    cpp: `
int modPow(int a, int b, int m) {
    if (b == 0) return 1 % m;
    long long half = modPow(a, b / 2, m);
    long long square = half * half % m;
    return b % 2 ? square * (a % m) % m : square;
}
`,
    wrongIs: 'computes the full power first, which loses digits',
    wrong: 'function modPow(a, b, m) { return Math.pow(a, b) % m; }',
    slowIs: 'multiplies b times',
    slow: {
      javascript: 'function modPow(a, b, m) { let r = 1 % m; for (let i = 0; i < b; i += 1) r = (r * (a % m)) % m; return r; }',
      python: `
def mod_pow(a, b, m):
    r = 1 % m
    for _ in range(b):
        r = r * a % m
    return r
`,
      cpp: `
int modPow(int a, int b, int m) {
    long long r = 1 % m;
    for (int i = 0; i < b; ++i) r = r * (a % m) % m;
    return r;
}
`,
    },
  },
};
