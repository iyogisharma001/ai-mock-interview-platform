// Solutions that prove the batch 3 test suites. The fields are explained in batch1.js and batch2.js.
// Python stops at about 1,000 nested calls (fewer with lru_cache), so where recursion is a normal answer the
// inputs are kept shallow, and the Python solution here is recursive to prove that it still passes.
const one = (next, lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
const ints = (next, min, max, lo, hi) => Array.from({ length: one(next, min, max) }, () => one(next, lo, hi));
const pick = (next, abc) => abc[one(next, 0, abc.length - 1)];
const sorted = (list) => [...list].sort((a, b) => a - b);
const unique = (list) => [...new Set(list)];

export const SOLUTIONS = {
  'Median of Two Sorted Arrays': {
    random: (next) => [sorted(ints(next, 0, 6, -9, 9)), sorted(ints(next, 1, 6, -9, 9))],
    python: `
from statistics import median

def find_median_sorted_arrays(nums1, nums2):
    return median(nums1 + nums2)
`,
    cpp: `
double findMedianSortedArrays(vector<int>& a, vector<int>& b) {
    vector<int> all;
    merge(a.begin(), a.end(), b.begin(), b.end(), back_inserter(all));
    int n = all.size();
    return n % 2 ? all[n / 2] : (all[n / 2 - 1] + all[n / 2]) / 2.0;
}
`,
    wrongIs: 'drops the .5',
    wrong: `function findMedianSortedArrays(a, b) {
  const all = [...a, ...b].sort((x, y) => x - y); const n = all.length;
  return n % 2 ? all[(n - 1) / 2] : Math.trunc((all[n / 2 - 1] + all[n / 2]) / 2);
}`,
    noSlow: 'even joining and sorting both arrays takes milliseconds',
  },

  'Evaluate Reverse Polish Notation': {
    random: (next) => {
      // Builds a valid expression, and keeps its value so that nothing is divided by zero.
      const make = (depth) => {
        if (depth === 0 || next() < 0.2) { const v = one(next, -9, 9); return { v, tokens: [String(v)] }; }
        const a = make(depth - 1);
        const b = make(depth - 1);
        const op = pick(next, b.v === 0 ? '+-*' : '+-*//');
        const v = { '+': a.v + b.v, '-': a.v - b.v, '*': a.v * b.v, '/': Math.trunc(a.v / b.v) }[op];
        return { v, tokens: [...a.tokens, ...b.tokens, op] };
      };
      return [make(3).tokens];
    },
    python: `
def eval_rpn(tokens):
    tokens = list(tokens)
    def value():
        t = tokens.pop()
        if t not in ("+", "-", "*", "/"):
            return int(t)
        b, a = value(), value()
        if t == "+":
            return a + b
        if t == "-":
            return a - b
        if t == "*":
            return a * b
        return int(a / b)
    return value()
`,
    cpp: `
int evalRpn(vector<string>& tokens) {
    stack<int> st;
    for (auto& t : tokens) {
        if (t.size() > 1 || isdigit((unsigned char)t[0])) { st.push(stoi(t)); continue; }
        int b = st.top(); st.pop();
        int a = st.top(); st.pop();
        st.push(t == "+" ? a + b : t == "-" ? a - b : t == "*" ? a * b : a / b);
    }
    return st.top();
}
`,
    wrongIs: 'rounds a negative division down, as // does in Python',
    wrong: `function evalRpn(tokens) {
  const st = [];
  for (const t of tokens) {
    if (!['+', '-', '*', '/'].includes(t)) { st.push(Number(t)); continue; }
    const b = st.pop(), a = st.pop();
    st.push(t === '+' ? a + b : t === '-' ? a - b : t === '*' ? a * b : Math.floor(a / b));
  }
  return st[0];
}`,
    noSlow: 'an input long enough to stop one would also stop correct recursive solutions',
  },

  'Asteroid Collision': {
    random: (next) => [ints(next, 1, 8, 1, 5).map((x) => (next() < 0.5 ? -x : x))],
    python: `
def asteroid_collision(asteroids):
    left, stack = [], []
    for a in asteroids:
        if a > 0:
            stack.append(a)
            continue
        while stack and stack[-1] < -a:
            stack.pop()
        if not stack:
            left.append(a)
        elif stack[-1] == -a:
            stack.pop()
    return left + stack
`,
    cpp: `
vector<int> asteroidCollision(vector<int>& a) {
    int top = 0; // a[0..top) is what is left so far
    for (int i = 0; i < (int)a.size(); ++i) {
        int x = a[i];
        bool alive = true;
        while (alive && x < 0 && top > 0 && a[top - 1] > 0) {
            alive = a[top - 1] < -x;
            if (a[top - 1] <= -x) --top;
        }
        if (alive) a[top++] = x;
    }
    a.resize(top);
    return a;
}
`,
    wrongIs: 'stops after one collision',
    wrong: `function asteroidCollision(list) {
  const out = [];
  for (const x of list) {
    const top = out[out.length - 1];
    if (x > 0 || !(top > 0)) out.push(x);
    else if (top < -x) { out.pop(); out.push(x); }
    else if (top === -x) out.pop();
  }
  return out;
}`,
    slowIs: 'builds the whole list again after every collision',
    slow: {
      javascript: `function asteroidCollision(a) {
  for (;;) {
    const next = []; let hit = false;
    for (let i = 0; i < a.length; i += 1) {
      if (!hit && a[i] > 0 && a[i + 1] < 0) { hit = true; if (a[i] > -a[i + 1]) next.push(a[i]); else if (a[i] < -a[i + 1]) next.push(a[i + 1]); i += 1; } else next.push(a[i]);
    }
    if (!hit) return a;
    a = next;
  }
}`,
      python: `
def asteroid_collision(a):
    while True:
        for i in range(len(a) - 1):
            if a[i] > 0 > a[i + 1]:
                keep = [] if a[i] == -a[i + 1] else [max(a[i], a[i + 1], key=abs)]
                a = a[:i] + keep + a[i + 2:]
                break
        else:
            return a
`,
      cpp: `
vector<int> asteroidCollision(vector<int>& start) {
    vector<int> a = start;
    for (;;) {
        vector<int> next; bool hit = false;
        for (int i = 0; i < (int)a.size(); ++i) {
            if (!hit && a[i] > 0 && i + 1 < (int)a.size() && a[i + 1] < 0) { hit = true; if (a[i] > -a[i + 1]) next.push_back(a[i]); else if (a[i] < -a[i + 1]) next.push_back(a[i + 1]); ++i; }
            else next.push_back(a[i]);
        }
        if (!hit) return a;
        a = next;
    }
}
`,
    },
  },

  'Decode String': {
    random: (next) => {
      const make = (depth) => Array.from({ length: one(next, 1, 3) }, () => (depth === 0 || next() < 0.5 ? pick(next, 'abc') : `${one(next, 1, 11)}[${make(depth - 1)}]`)).join('');
      return [make(2)];
    },
    python: `
import re

def decode_string(s):
    while "[" in s:
        s = re.sub(r"(\\d+)\\[([a-z]*)\\]", lambda m: int(m[1]) * m[2], s)
    return s
`,
    cpp: `
string part(const string& s, size_t& i) {
    string out;
    while (i < s.size() && s[i] != ']') {
        if (!isdigit((unsigned char)s[i])) { out += s[i++]; continue; }
        int k = 0;
        while (isdigit((unsigned char)s[i])) k = k * 10 + (s[i++] - '0');
        ++i;
        string inner = part(s, i);
        ++i;
        while (k--) out += inner;
    }
    return out;
}
string decodeString(string s) { size_t i = 0; return part(s, i); }
`,
    wrongIs: 'reads only the last digit of a count such as 12',
    wrong: `function decodeString(s) {
  const st = []; let cur = '', k = 0;
  for (const c of s) {
    if (c >= '0' && c <= '9') k = Number(c);
    else if (c === '[') { st.push([cur, k]); cur = ''; k = 0; }
    else if (c === ']') { const [before, n] = st.pop(); cur = before + cur.repeat(n); }
    else cur += c;
  }
  return cur;
}`,
    noSlow: 'nearly all of the work is writing the answer, which must stay small enough to download',
  },

  'Insert Interval': {
    random: (next) => {
      const list = [];
      let x = one(next, 0, 4);
      for (let i = one(next, 0, 5); i > 0; i -= 1) { const end = x + one(next, 0, 3); list.push([x, end]); x = end + one(next, 1, 4); }
      const from = one(next, 0, 20);
      return [list, [from, from + one(next, 0, 8)]];
    },
    python: `
def insert(intervals, new_interval):
    out = []
    for start, end in sorted(intervals + [new_interval]):
        if out and start <= out[-1][1]:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out
`,
    cpp: `
vector<vector<int>> insert(vector<vector<int>>& a, vector<int>& x) {
    auto from = lower_bound(a.begin(), a.end(), x[0], [](const vector<int>& v, int s) { return v[1] < s; });
    auto to = upper_bound(a.begin(), a.end(), x[1], [](int e, const vector<int>& v) { return e < v[0]; });
    if (from < to) { x[0] = min(x[0], (*from)[0]); x[1] = max(x[1], (*prev(to))[1]); }
    a.insert(a.erase(from, to), x);
    return a;
}
`,
    wrongIs: 'does not merge intervals that only touch',
    wrong: `function insert(intervals, x) {
  const before = intervals.filter((v) => v[1] <= x[0]), after = intervals.filter((v) => v[0] >= x[1]);
  let [s, e] = x;
  for (const v of intervals) if (v[1] > x[0] && v[0] < x[1]) { s = Math.min(s, v[0]); e = Math.max(e, v[1]); }
  return [...before, [s, e], ...after];
}`,
    noSlow: 'even adding the interval and sorting everything again takes milliseconds',
  },

  'Non-overlapping Intervals': {
    random: (next) => [Array.from({ length: one(next, 1, 8) }, () => { const s = one(next, -5, 9); return [s, s + one(next, 1, 6)]; })],
    python: `
from bisect import bisect_left
from functools import lru_cache

def erase_overlap_intervals(intervals):
    items = sorted(intervals)
    starts = [s for s, _ in items]
    @lru_cache(None)
    def keep(i):
        if i == len(items):
            return 0
        return max(keep(i + 1), 1 + keep(bisect_left(starts, items[i][1])))
    return len(items) - keep(0)
`,
    cpp: `
int eraseOverlapIntervals(vector<vector<int>>& a) {
    sort(a.begin(), a.end());
    int removed = 0, end = INT_MIN;
    for (auto& v : a) {
        if (v[0] >= end) end = v[1];
        else { ++removed; end = min(end, v[1]); }
    }
    return removed;
}
`,
    wrongIs: 'always keeps the interval that starts first',
    wrong: `function eraseOverlapIntervals(list) {
  const a = [...list].sort((x, y) => x[0] - y[0]); let removed = 0, end = -Infinity;
  for (const [s, e] of a) if (s >= end) end = e; else removed += 1;
  return removed;
}`,
    slowIs: 'tries keeping and removing every interval, without saving results',
    slow: {
      javascript: `function eraseOverlapIntervals(list) {
  const a = [...list].sort((x, y) => x[0] - y[0]);
  const go = (i, end) => (i === a.length ? 0 : Math.min(1 + go(i + 1, end), a[i][0] >= end ? go(i + 1, a[i][1]) : Infinity));
  return go(0, -Infinity);
}`,
      python: `
def erase_overlap_intervals(intervals):
    a = sorted(intervals)
    def go(i, end):
        if i == len(a):
            return 0
        drop = 1 + go(i + 1, end)
        return min(drop, go(i + 1, a[i][1])) if a[i][0] >= end else drop
    return go(0, float("-inf"))
`,
      cpp: `
int go(vector<vector<int>>& a, int i, int end) {
    if (i == (int)a.size()) return 0;
    int drop = 1 + go(a, i + 1, end);
    return a[i][0] >= end ? min(drop, go(a, i + 1, a[i][1])) : drop;
}
int eraseOverlapIntervals(vector<vector<int>>& a) { sort(a.begin(), a.end()); return go(a, 0, INT_MIN); }
`,
    },
  },

  'Jump Game II': {
    random: (next) => [ints(next, 1, 9, 1, 4)],
    python: `
from functools import lru_cache

def jump(nums):
    last = len(nums) - 1
    @lru_cache(None)
    def go(i):
        if i >= last:
            return 0
        return 1 + min((go(j) for j in range(i + 1, i + nums[i] + 1)), default=float("inf"))
    return go(0)
`,
    cpp: `
int jump(vector<int>& a) {
    int n = a.size();
    vector<int> best(n, INT_MAX);
    best[0] = 0;
    for (int i = 0; i < n; ++i) if (best[i] < INT_MAX) for (int j = i + 1; j <= min(n - 1, i + a[i]); ++j) best[j] = min(best[j], best[i] + 1);
    return best[n - 1];
}
`,
    wrongIs: 'always makes the longest jump',
    wrong: `function jump(nums) {
  let i = 0, jumps = 0;
  while (i < nums.length - 1) { i += nums[i]; jumps += 1; }
  return jumps;
}`,
    slowIs: 'tries every jump, without saving results',
    slow: {
      javascript: `function jump(a) {
  const go = (i) => { if (i >= a.length - 1) return 0; let best = Infinity; for (let j = 1; j <= a[i]; j += 1) best = Math.min(best, 1 + go(i + j)); return best; };
  return go(0);
}`,
      python: `
def jump(a):
    def go(i):
        if i >= len(a) - 1:
            return 0
        return 1 + min((go(i + j) for j in range(1, a[i] + 1)), default=float("inf"))
    return go(0)
`,
      cpp: `
int go(vector<int>& a, int i) {
    if (i >= (int)a.size() - 1) return 0;
    int best = 1000000;
    for (int j = 1; j <= a[i]; ++j) best = min(best, 1 + go(a, i + j));
    return best;
}
int jump(vector<int>& a) { return go(a, 0); }
`,
    },
  },

  'Task Scheduler': {
    random: (next) => [Array.from({ length: one(next, 1, 9) }, () => pick(next, 'ABCD')), one(next, 0, 4)],
    python: `
from collections import Counter

def least_interval(tasks, n):
    counts = sorted(Counter(tasks).values(), reverse=True)
    gaps = counts[0] - 1
    idle = gaps * n - sum(min(gaps, c) for c in counts[1:])
    return len(tasks) + max(0, idle)
`,
    // Jumps over idle time, instead of counting every unit.
    cpp: `
int leastInterval(vector<char>& tasks, int n) {
    map<char, int> count;
    for (char c : tasks) ++count[c];
    priority_queue<int> ready;
    for (auto& [c, k] : count) ready.push(k);
    queue<pair<long long, int>> waiting;
    long long time = 0;
    while (!ready.empty() || !waiting.empty()) {
        if (ready.empty()) time = max(time, waiting.front().first);
        while (!waiting.empty() && waiting.front().first <= time) { ready.push(waiting.front().second); waiting.pop(); }
        int left = ready.top() - 1; ready.pop();
        if (left) waiting.push({time + n + 1, left});
        ++time;
    }
    return time;
}
`,
    wrongIs: 'forgets that the answer is never less than the number of tasks',
    wrong: `function leastInterval(tasks, n) {
  const count = {}; for (const t of tasks) count[t] = (count[t] || 0) + 1;
  const all = Object.values(count), max = Math.max(...all);
  return (max - 1) * (n + 1) + all.filter((c) => c === max).length;
}`,
    slowIs: 'plays through every unit of time, idle ones too',
    slow: {
      javascript: `function leastInterval(tasks, n) {
  const count = new Array(26).fill(0), free = new Array(26).fill(0); for (const t of tasks) count[t.charCodeAt(0) - 65] += 1;
  let left = tasks.length, time = 0;
  for (; left > 0; time += 1) { let pick = -1; for (let c = 0; c < 26; c += 1) if (count[c] > 0 && free[c] <= time && (pick < 0 || count[c] > count[pick])) pick = c; if (pick >= 0) { count[pick] -= 1; free[pick] = time + n + 1; left -= 1; } }
  return time;
}`,
      python: `
from collections import Counter

def least_interval(tasks, n):
    count, free, time = Counter(tasks), {}, 0
    while count:
        ready = [t for t in count if free.get(t, 0) <= time]
        if ready:
            t = max(ready, key=count.get)
            free[t] = time + n + 1
            count[t] -= 1
            if not count[t]:
                del count[t]
        time += 1
    return time
`,
      cpp: `
int leastInterval(vector<char>& tasks, int n) {
    vector<long long> count(26), ready(26); for (char c : tasks) ++count[c - 'A'];
    int left = tasks.size(); long long time = 0;
    for (; left > 0; ++time) { int pick = -1; for (int c = 0; c < 26; ++c) if (count[c] > 0 && ready[c] <= time && (pick < 0 || count[c] > count[pick])) pick = c; if (pick >= 0) { --count[pick]; ready[pick] = time + n + 1; --left; } }
    return time;
}
`,
    },
  },

  Permutations: {
    random: (next) => [unique(ints(next, 1, 5, -9, 9))],
    // Returns tuples, in a different outer order from the reference.
    python: `
from itertools import permutations

def permute(nums):
    return list(permutations(nums))[::-1]
`,
    cpp: `
vector<vector<int>> permute(vector<int>& nums) {
    vector<vector<int>> out{{}};
    for (int x : nums) {
        vector<vector<int>> longer;
        for (auto& p : out) for (size_t i = 0; i <= p.size(); ++i) { auto q = p; q.insert(q.begin() + i, x); longer.push_back(q); }
        out = longer;
    }
    return out;
}
`,
    // Every list it returns holds the right numbers, so only their order inside the list shows the mistake.
    wrongIs: 'swaps numbers but never swaps them back, so some orders repeat',
    wrong: `function permute(nums) {
  const out = [];
  const go = (at) => { if (at === nums.length) { out.push([...nums]); return; } for (let i = at; i < nums.length; i += 1) { [nums[at], nums[i]] = [nums[i], nums[at]]; go(at + 1); } };
  go(0);
  return out;
}`,
    noSlow: 'the number of answers grows so quickly that only short lists can be used',
  },

  'Word Search': {
    random: (next) => {
      const w = one(next, 1, 3);
      return [Array.from({ length: one(next, 1, 3) }, () => Array.from({ length: w }, () => pick(next, 'abc'))), Array.from({ length: one(next, 1, 5) }, () => pick(next, 'abc')).join('')];
    },
    python: `
def exist(board, word):
    def go(r, c, i, used):
        if not (0 <= r < len(board) and 0 <= c < len(board[0])) or (r, c) in used or board[r][c] != word[i]:
            return False
        if i == len(word) - 1:
            return True
        used = used | {(r, c)}
        return any(go(r + a, c + b, i + 1, used) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)))
    return any(go(r, c, 0, frozenset()) for r in range(len(board)) for c in range(len(board[0])))
`,
    // Breadth first: keeps every path that matches so far, and makes them all one letter longer.
    cpp: `
bool exist(vector<vector<char>>& board, string word) {
    int h = board.size(), w = board[0].size();
    vector<vector<int>> paths;
    for (int i = 0; i < h * w; ++i) if (board[i / w][i % w] == word[0]) paths.push_back({i});
    for (size_t k = 1; k < word.size(); ++k) {
        vector<vector<int>> longer;
        for (auto& p : paths) {
            int r = p.back() / w, c = p.back() % w;
            for (auto [a, b] : {pair{r + 1, c}, pair{r - 1, c}, pair{r, c + 1}, pair{r, c - 1}}) {
                if (a < 0 || b < 0 || a >= h || b >= w || board[a][b] != word[k] || count(p.begin(), p.end(), a * w + b)) continue;
                longer.push_back(p);
                longer.back().push_back(a * w + b);
            }
        }
        paths = longer;
    }
    return !paths.empty();
}
`,
    wrongIs: 'uses the same cell twice',
    wrong: `function exist(board, word) {
  const go = (r, c, i) => i === word.length || (board[r]?.[c] === word[i] && (go(r + 1, c, i + 1) || go(r - 1, c, i + 1) || go(r, c + 1, i + 1) || go(r, c - 1, i + 1)));
  return board.some((row, r) => row.some((_, c) => go(r, c, 0)));
}`,
    slowIs: 'builds every path of the right length before comparing it with the word',
    slow: {
      javascript: `function exist(board, word) {
  const used = board.map((row) => row.map(() => false));
  const go = (r, c, made) => {
    if (made.length === word.length) return made === word;
    if (r < 0 || c < 0 || r >= board.length || c >= board[0].length || used[r][c]) return false;
    used[r][c] = true; const s = made + board[r][c];
    const ok = go(r + 1, c, s) || go(r - 1, c, s) || go(r, c + 1, s) || go(r, c - 1, s);
    used[r][c] = false; return ok;
  };
  return board.some((row, r) => row.some((_, c) => go(r, c, '')));
}`,
      python: `
def exist(board, word):
    used = set()
    def go(r, c, made):
        if len(made) == len(word):
            return made == word
        if not (0 <= r < len(board) and 0 <= c < len(board[0])) or (r, c) in used:
            return False
        used.add((r, c))
        s = made + board[r][c]
        ok = go(r + 1, c, s) or go(r - 1, c, s) or go(r, c + 1, s) or go(r, c - 1, s)
        used.discard((r, c))
        return ok
    return any(go(r, c, "") for r in range(len(board)) for c in range(len(board[0])))
`,
      cpp: `
bool go(vector<vector<char>>& b, const string& word, int r, int c, string made, vector<vector<bool>>& used) {
    if (made.size() == word.size()) return made == word;
    if (r < 0 || c < 0 || r >= (int)b.size() || c >= (int)b[0].size() || used[r][c]) return false;
    used[r][c] = true; made += b[r][c];
    bool ok = go(b, word, r + 1, c, made, used) || go(b, word, r - 1, c, made, used) || go(b, word, r, c + 1, made, used) || go(b, word, r, c - 1, made, used);
    used[r][c] = false; return ok;
}
bool exist(vector<vector<char>>& b, string word) {
    vector<vector<bool>> used(b.size(), vector<bool>(b[0].size()));
    for (int r = 0; r < (int)b.size(); ++r) for (int c = 0; c < (int)b[0].size(); ++c) if (go(b, word, r, c, "", used)) return true;
    return false;
}
`,
    },
  },

  'Course Schedule': {
    random: (next) => {
      const n = one(next, 1, 6);
      const pairs = new Set();
      if (n > 1) for (let i = one(next, 0, 7); i > 0; i -= 1) { const a = one(next, 0, n - 1); pairs.add(`${a},${(a + one(next, 1, n - 1)) % n}`); }
      return [n, [...pairs].map((p) => p.split(',').map(Number))];
    },
    // Depth first and recursive; the reference is breadth first.
    python: `
def can_finish(num_courses, prerequisites):
    needs = [[] for _ in range(num_courses)]
    for a, b in prerequisites:
        needs[a].append(b)
    state = [0] * num_courses
    def ok(c):
        if state[c]:
            return state[c] == 2
        state[c] = 1
        if not all(ok(b) for b in needs[c]):
            return False
        state[c] = 2
        return True
    return all(ok(c) for c in range(num_courses))
`,
    // Changes its input: drops every pair whose prerequisite is done, until nothing more can be taken.
    cpp: `
bool canFinish(int n, vector<vector<int>>& pairs) {
    vector<bool> done(n);
    for (;;) {
        vector<bool> blocked(n);
        for (auto& p : pairs) blocked[p[0]] = true;
        bool moved = false;
        for (int c = 0; c < n; ++c) if (!done[c] && !blocked[c]) { done[c] = true; moved = true; }
        if (!moved) return pairs.empty();
        pairs.erase(remove_if(pairs.begin(), pairs.end(), [&](const vector<int>& p) { return done[p[1]]; }), pairs.end());
    }
}
`,
    wrongIs: 'sees a loop when two courses share a prerequisite',
    wrong: `function canFinish(n, pairs) {
  const needs = Array.from({ length: n }, () => []); for (const [a, b] of pairs) needs[a].push(b);
  const ok = (c, seen) => { if (seen.has(c)) return false; seen.add(c); return needs[c].every((b) => ok(b, seen)); };
  return needs.every((_, c) => ok(c, new Set()));
}`,
    slowIs: 'follows every chain again, without remembering finished courses',
    slow: {
      javascript: `function canFinish(n, pairs) {
  const needs = Array.from({ length: n }, () => []); for (const [a, b] of pairs) needs[a].push(b);
  const path = new Set();
  const ok = (c) => { if (path.has(c)) return false; path.add(c); const good = needs[c].every(ok); path.delete(c); return good; };
  return needs.every((_, c) => ok(c));
}`,
      python: `
def can_finish(n, pairs):
    needs = [[] for _ in range(n)]
    for a, b in pairs:
        needs[a].append(b)
    path = set()
    def ok(c):
        if c in path:
            return False
        path.add(c)
        good = all(ok(b) for b in needs[c])
        path.discard(c)
        return good
    return all(ok(c) for c in range(n))
`,
      cpp: `
bool ok(vector<vector<int>>& needs, vector<bool>& path, int c) {
    if (path[c]) return false;
    path[c] = true; bool good = true;
    for (int b : needs[c]) if (!ok(needs, path, b)) { good = false; break; }
    path[c] = false; return good;
}
bool canFinish(int n, vector<vector<int>>& pairs) {
    vector<vector<int>> needs(n); for (auto& p : pairs) needs[p[0]].push_back(p[1]);
    vector<bool> path(n);
    for (int c = 0; c < n; ++c) if (!ok(needs, path, c)) return false;
    return true;
}
`,
    },
  },

  'Rotting Oranges': {
    random: (next) => { const w = one(next, 1, 4); return [Array.from({ length: one(next, 1, 4) }, () => Array.from({ length: w }, () => pick(next, [0, 1, 1, 1, 2])))]; },
    // Depth first and recursive; the reference is breadth first.
    python: `
def oranges_rotting(grid):
    h, w = len(grid), len(grid[0])
    best = [[float("inf")] * w for _ in range(h)]
    def spread(r, c, t):
        if 0 <= r < h and 0 <= c < w and grid[r][c] and t < best[r][c]:
            best[r][c] = t
            for a, b in ((r + 1, c), (r, c + 1), (r - 1, c), (r, c - 1)):
                spread(a, b, t + 1)
    for r in range(h):
        for c in range(w):
            if grid[r][c] == 2:
                spread(r, c, 0)
    last = max((best[r][c] for r in range(h) for c in range(w) if grid[r][c]), default=0)
    return -1 if last == float("inf") else last
`,
    // Changes its input: writes the minute into the grid.
    cpp: `
int orangesRotting(vector<vector<int>>& g) {
    int h = g.size(), w = g[0].size();
    for (int now = 2; ; ++now) {
        bool fresh = false, spread = false;
        for (int r = 0; r < h; ++r) for (int c = 0; c < w; ++c) {
            if (g[r][c] != 1) continue;
            if ((r && g[r - 1][c] == now) || (c && g[r][c - 1] == now) || (r + 1 < h && g[r + 1][c] == now) || (c + 1 < w && g[r][c + 1] == now)) { g[r][c] = now + 1; spread = true; }
            else fresh = true;
        }
        if (!spread) return fresh ? -1 : now - 2;
    }
}
`,
    wrongIs: 'lets an orange that has just gone bad spread in the same minute',
    wrong: `function orangesRotting(g) {
  for (let t = 0; ; t += 1) {
    let changed = false;
    for (let r = 0; r < g.length; r += 1) for (let c = 0; c < g[0].length; c += 1) if (g[r][c] === 1 && [g[r - 1]?.[c], g[r + 1]?.[c], g[r][c - 1], g[r][c + 1]].includes(2)) { g[r][c] = 2; changed = true; }
    if (!changed) return g.some((row) => row.includes(1)) ? -1 : t;
  }
}`,
    slowIs: 'follows every possible path from each rotten orange',
    slow: {
      javascript: `function orangesRotting(g) {
  const best = g.map((row) => row.map(() => Infinity)), used = g.map((row) => row.map(() => false));
  const go = (r, c, t) => { if (!g[r]?.[c] || used[r][c]) return; used[r][c] = true; best[r][c] = Math.min(best[r][c], t); go(r + 1, c, t + 1); go(r - 1, c, t + 1); go(r, c + 1, t + 1); go(r, c - 1, t + 1); used[r][c] = false; };
  g.forEach((row, r) => row.forEach((x, c) => { if (x === 2) go(r, c, 0); }));
  let last = 0; g.forEach((row, r) => row.forEach((x, c) => { if (x) last = Math.max(last, best[r][c]); }));
  return last === Infinity ? -1 : last;
}`,
      python: `
def oranges_rotting(g):
    h, w = len(g), len(g[0])
    best, used = {}, set()
    def go(r, c, t):
        if not (0 <= r < h and 0 <= c < w) or not g[r][c] or (r, c) in used:
            return
        used.add((r, c))
        best[r, c] = min(best.get((r, c), t), t)
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            go(a, b, t + 1)
        used.discard((r, c))
    cells = [(r, c) for r in range(h) for c in range(w) if g[r][c]]
    for r, c in cells:
        if g[r][c] == 2:
            go(r, c, 0)
    return max((best[x] for x in cells), default=0) if all(x in best for x in cells) else -1
`,
      cpp: `
void go(vector<vector<int>>& g, vector<vector<int>>& best, vector<vector<bool>>& used, int r, int c, int t) {
    if (r < 0 || c < 0 || r >= (int)g.size() || c >= (int)g[0].size() || !g[r][c] || used[r][c]) return;
    used[r][c] = true; best[r][c] = min(best[r][c], t);
    go(g, best, used, r + 1, c, t + 1); go(g, best, used, r - 1, c, t + 1); go(g, best, used, r, c + 1, t + 1); go(g, best, used, r, c - 1, t + 1);
    used[r][c] = false;
}
int orangesRotting(vector<vector<int>>& g) {
    int h = g.size(), w = g[0].size(), last = 0;
    vector<vector<int>> best(h, vector<int>(w, INT_MAX)); vector<vector<bool>> used(h, vector<bool>(w));
    for (int r = 0; r < h; ++r) for (int c = 0; c < w; ++c) if (g[r][c] == 2) go(g, best, used, r, c, 0);
    for (int r = 0; r < h; ++r) for (int c = 0; c < w; ++c) if (g[r][c]) last = max(last, best[r][c]);
    return last == INT_MAX ? -1 : last;
}
`,
    },
  },

  'House Robber II': {
    random: (next) => [ints(next, 1, 9, 0, 12)],
    python: `
from functools import lru_cache

def rob(nums):
    if len(nums) == 1:
        return nums[0]
    @lru_cache(None)
    def best(i, end):
        return 0 if i >= end else max(best(i + 1, end), nums[i] + best(i + 2, end))
    return max(best(0, len(nums) - 1), best(1, len(nums)))
`,
    cpp: `
int rob(vector<int>& a) {
    int n = a.size(), answer = a[0];
    for (int first = 0; first < 2; ++first) { // rob the first house, or not
        vector<int> dp(n + 1);
        if (first) dp[1] = a[0];
        for (int i = 1; i < n; ++i) dp[i + 1] = max(dp[i], (first && i == n - 1) || (first && i == 1) ? 0 : dp[i - 1] + a[i]);
        answer = max(answer, dp[n]);
    }
    return answer;
}
`,
    wrongIs: 'forgets that the first and last houses are neighbours',
    wrong: `function rob(nums) {
  let take = 0, skip = 0;
  for (const x of nums) [take, skip] = [skip + x, Math.max(take, skip)];
  return Math.max(take, skip);
}`,
    slowIs: 'tries robbing and skipping every house, without saving results',
    slow: {
      javascript: `function rob(a) {
  const go = (i, end) => (i >= end ? 0 : Math.max(go(i + 1, end), a[i] + go(i + 2, end)));
  return a.length === 1 ? a[0] : Math.max(go(0, a.length - 1), go(1, a.length));
}`,
      python: `
def rob(a):
    def go(i, end):
        return 0 if i >= end else max(go(i + 1, end), a[i] + go(i + 2, end))
    return a[0] if len(a) == 1 else max(go(0, len(a) - 1), go(1, len(a)))
`,
      cpp: `
int go(vector<int>& a, int i, int end) { return i >= end ? 0 : max(go(a, i + 1, end), a[i] + go(a, i + 2, end)); }
int rob(vector<int>& a) { int n = a.size(); return n == 1 ? a[0] : max(go(a, 0, n - 1), go(a, 1, n)); }
`,
    },
  },

  'Coin Change II': {
    random: (next) => [one(next, 0, 25), unique(ints(next, 1, 4, 1, 9))],
    python: `
from functools import lru_cache

def change(amount, coins):
    @lru_cache(None)
    def ways(i, left):
        if left == 0:
            return 1
        if left < 0 or i == len(coins):
            return 0
        return ways(i, left - coins[i]) + ways(i + 1, left)
    return ways(0, amount)
`,
    cpp: `
int change(int amount, vector<int>& coins) {
    int n = coins.size();
    vector<vector<int>> dp(n + 1, vector<int>(amount + 1));
    dp[0][0] = 1;
    for (int i = 1; i <= n; ++i) for (int a = 0; a <= amount; ++a) dp[i][a] = dp[i - 1][a] + (a >= coins[i - 1] ? dp[i][a - coins[i - 1]] : 0);
    return dp[n][amount];
}
`,
    wrongIs: 'counts the same coins in a different order again',
    wrong: `function change(amount, coins) {
  const dp = Array(amount + 1).fill(0); dp[0] = 1;
  for (let a = 1; a <= amount; a += 1) for (const c of coins) if (c <= a) dp[a] += dp[a - c];
  return dp[amount];
}`,
    slowIs: 'builds every combination one at a time',
    slow: {
      javascript: `function change(amount, coins) {
  const go = (i, left) => (left === 0 ? 1 : left < 0 || i === coins.length ? 0 : go(i, left - coins[i]) + go(i + 1, left));
  return go(0, amount);
}`,
      python: `
def change(amount, coins):
    def go(i, left):
        if left == 0:
            return 1
        if left < 0 or i == len(coins):
            return 0
        return go(i, left - coins[i]) + go(i + 1, left)
    return go(0, amount)
`,
      cpp: `
int go(vector<int>& coins, int i, int left) { return left == 0 ? 1 : left < 0 || i == (int)coins.size() ? 0 : go(coins, i, left - coins[i]) + go(coins, i + 1, left); }
int change(int amount, vector<int>& coins) { return go(coins, 0, amount); }
`,
    },
  },

  'Partition Equal Subset Sum': {
    random: (next) => [ints(next, 1, 8, 1, 9)],
    python: `
from functools import lru_cache

def can_partition(nums):
    if sum(nums) % 2:
        return False
    @lru_cache(None)
    def go(i, left):
        if left == 0:
            return True
        if left < 0 or i == len(nums):
            return False
        return go(i + 1, left - nums[i]) or go(i + 1, left)
    return go(0, sum(nums) // 2)
`,
    cpp: `
bool canPartition(vector<int>& nums) {
    int sum = accumulate(nums.begin(), nums.end(), 0);
    if (sum % 2) return false;
    vector<bool> can(sum / 2 + 1);
    can[0] = true;
    for (int x : nums) for (int s = sum / 2; s >= x; --s) if (can[s - x]) can[s] = true;
    return can[sum / 2];
}
`,
    wrongIs: 'always gives the next largest number to the smaller side',
    wrong: `function canPartition(nums) {
  let a = 0, b = 0;
  for (const x of [...nums].sort((p, q) => q - p)) if (a <= b) a += x; else b += x;
  return a === b;
}`,
    slowIs: 'tries every subset, without saving results',
    slow: {
      javascript: `function canPartition(nums) {
  const sum = nums.reduce((a, b) => a + b, 0);
  const go = (i, left) => left === 0 || (left > 0 && i < nums.length && (go(i + 1, left - nums[i]) || go(i + 1, left)));
  return sum % 2 === 0 && go(0, sum / 2);
}`,
      python: `
def can_partition(nums):
    def go(i, left):
        return left == 0 or (left > 0 and i < len(nums) and (go(i + 1, left - nums[i]) or go(i + 1, left)))
    return sum(nums) % 2 == 0 and go(0, sum(nums) // 2)
`,
      cpp: `
bool go(vector<int>& a, int i, int left) { return left == 0 || (left > 0 && i < (int)a.size() && (go(a, i + 1, left - a[i]) || go(a, i + 1, left))); }
bool canPartition(vector<int>& a) { int sum = accumulate(a.begin(), a.end(), 0); return sum % 2 == 0 && go(a, 0, sum / 2); }
`,
    },
  },
};
