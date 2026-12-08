"""Generate sequential, self-paced 20-subject curriculum for LUNA's Centre."""

import json
from pathlib import Path
import sys

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from extra_questions import EXTRA_TOPIC_QUESTIONS  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "docs" / "data" / "curriculum.json"


def q(qid: str, title: str, difficulty: str, source: str, url: str, explanation: str) -> dict:
    return {
        "id": qid,
        "title": title,
        "difficulty": difficulty,
        "source": source,
        "url": url,
        "explanation": explanation,
    }


def topic(
    tid: str,
    title: str,
    subtopics: list[str],
    lesson: str,
    example: str,
    exercise: str,
    interview_qs: list[str],
    revision_summary: str,
    questions: list[dict],
    resources: list[dict[str, str]] | None = None,
) -> dict:
    return {
        "id": tid,
        "title": title,
        "subtopics": subtopics,
        "concept_lesson": lesson,
        "example": example,
        "practical_exercise": exercise,
        "interview_questions": interview_qs,
        "revision_summary": revision_summary,
        "questions": questions,
        "resources": resources or [],
    }


def chapter(cid: str, title: str, topics: list[dict]) -> dict:
    return {"id": cid, "title": title, "topics": topics}


SUBJECTS = [
    {
        "id": "python",
        "nav_label": "Python",
        "title": "Python Programming",
        "description": "Sequential Python mastery from core data structures and idioms to NumPy, asyncio, and clean engineering.",
        "chapters": [
            chapter("py-ch1", "Chapter 1: Core Language & Built-in Data Structures", [
                topic(
                    "py-core",
                    "Core Syntax, Lists, Dicts, Sets & Comprehensions",
                    ["Mutables vs immutables", "Dict/set O(1) hashing", "List & dict comprehensions", "zip & enumerate"],
                    "Python dictionaries and sets use hash tables giving O(1) average lookup. Prefer comprehensions and tuple unpacking for readable, fast transformations.",
                    "counts = {w: len(w) for w in ['sql', 'python', 'ml'] if len(w) > 2}",
                    "Write a function that groups words by length using dict comprehensions and returns unique sorted lengths.",
                    ["Difference between list and tuple beyond mutability?", "Why must dictionary keys be hashable?"],
                    "Use sets for membership tests, dicts for frequency/mapping, and comprehensions over verbose append loops.",
                    [
                        q("py-q1", "W3Schools Python Lists & Comprehensions Exercises", "Easy", "W3Schools", "https://www.w3schools.com/python/python_lists_comprehension.asp", "Practice filtering and transforming lists cleanly in one expression."),
                        q("py-q2", "Two Sum (Dict Index Lookup)", "Easy", "LeetCode", "https://leetcode.com/problems/two-sum/", "Store value -> index in a dict for a single O(n) pass."),
                        q("py-q3", "Contains Duplicate (Set Membership)", "Easy", "LeetCode", "https://leetcode.com/problems/contains-duplicate/", "Compare len(set(nums)) with len(nums) or early-exit on seen."),
                    ],
                    [{"label": "W3Schools Python", "url": "https://www.w3schools.com/python/"}],
                ),
                topic(
                    "py-collections",
                    "collections, itertools & Sorting Patterns",
                    ["Counter & defaultdict", "deque O(1) pops", "custom sort keys", "itertools combinations"],
                    "The standard library `collections` and `itertools` eliminate boilerplate and avoid subtle KeyError or O(n) list.pop(0) performance bugs.",
                    "from collections import Counter, deque\ntop2 = Counter('abracadabra').most_common(2)",
                    "Build a sliding window logger using collections.deque(maxlen=5) and test Counter frequency arithmetic.",
                    ["Why is list.pop(0) O(n) while deque.popleft() is O(1)?", "How does defaultdict differ from dict.setdefault?"],
                    "Use Counter for frequencies, deque for queues/BFS, and tuple sort keys for multi-criteria ordering.",
                    [
                        q("py-q4", "Valid Anagram using Counter", "Easy", "LeetCode", "https://leetcode.com/problems/valid-anagram/", "Compare Counter(s) == Counter(t) in O(n) time."),
                        q("py-q5", "Group Anagrams using defaultdict(list)", "Medium", "LeetCode", "https://leetcode.com/problems/group-anagrams/", "Key by tuple(sorted(word)) or 26-letter frequency tuple."),
                        q("py-q6", "Top K Frequent Elements", "Medium", "LeetCode", "https://leetcode.com/problems/top-k-frequent-elements/", "Use Counter + heapq.nlargest or bucket sort in O(n)."),
                    ],
                    [{"label": "Python Docs: collections", "url": "https://docs.python.org/3/library/collections.html"}],
                ),
            ]),
            chapter("py-ch2", "Chapter 2: OOP, Generators & Clean Engineering", [
                topic(
                    "py-oop",
                    "Object-Oriented Python, Dataclasses & Typing",
                    ["Classes & dunder methods", "Composition vs inheritance", "@dataclass", "Type annotations"],
                    "Dataclasses cut boilerplate for data containers while type hints make pipelines self-documenting and statically checkable.",
                    "from dataclasses import dataclass\n@dataclass(frozen=True)\nclass Sample:\n    x: float\n    y: int",
                    "Model an immutable DatasetRecord dataclass with a validation method.",
                    ["When should you use composition instead of inheritance?", "What does frozen=True do on a dataclass?"],
                    "Prefer small single-responsibility classes, type hints on public APIs, and dataclasses for structured state.",
                    [
                        q("py-q7", "W3Schools Python Classes & Objects Quiz", "Easy", "W3Schools", "https://www.w3schools.com/python/python_classes.asp", "Practice __init__, self, methods, and inheritance."),
                        q("py-q8", "Design LRU Cache (OrderedDict / Class Design)", "Medium", "LeetCode", "https://leetcode.com/problems/lru-cache/", "Combine a dict with doubly linked list or OrderedDict.move_to_end."),
                    ],
                ),
                topic(
                    "py-func",
                    "Iterators, Generators, Decorators & Context Managers",
                    ["yield & lazy evaluation", "functools.wraps & lru_cache", "with contextlib"],
                    "Generators process arbitrarily large files with O(1) memory because items are yielded lazily one at a time.",
                    "def read_chunks(path):\n    with open(path) as f:\n        for line in f:\n            yield line.strip()",
                    "Write a timing decorator using functools.wraps and a generator that streams filtered CSV lines.",
                    ["Difference between returning a list and yielding from a generator?", "Why use @functools.wraps in decorators?"],
                    "Use yield for streaming pipelines, lru_cache for memoization, and `with` for deterministic resource cleanup.",
                    [
                        q("py-q9", "W3Schools Iterators & Generators", "Easy", "W3Schools", "https://www.w3schools.com/python/python_iterators.asp", "Understand __iter__ and __next__ protocol."),
                        q("py-q10", "W3Schools Python Decorators", "Medium", "W3Schools", "https://www.w3schools.com/python/python_decorators.asp", "Wrap functions cleanly preserving metadata."),
                    ],
                ),
                topic(
                    "py-numpy",
                    "NumPy Vectorization & Broadcasting",
                    ["ndarray shapes & axes", "Broadcasting rules", "Matrix ops & stability"],
                    "Vectorizing loops into NumPy C/BLAS array operations gives 10x–100x speedups and underpins every ML library.",
                    "qn = Q / np.maximum(np.linalg.norm(Q, axis=1, keepdims=True), 1e-12)\nsim = qn @ dn.T",
                    "Compute pairwise Euclidean distances between N points and K centroids without any Python for-loop.",
                    ["Explain NumPy broadcasting alignment from trailing dimensions.", "Why keep keepdims=True when normalizing rows?"],
                    "Always verify tensor shapes, watch out for silent broadcasting bugs, and guard divisions with eps.",
                    [
                        q("py-q11", "Vectorized Cosine Similarity Implementation", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/nlp/cosine-similarity/", "Normalize along axis=1 with keepdims=True before matrix multiply."),
                        q("py-q12", "W3Schools NumPy Tutorial & Exercises", "Easy", "W3Schools", "https://www.w3schools.com/python/numpy/default.asp", "Practice slicing, reshaping, and array arithmetic."),
                    ],
                ),
                topic(
                    "py-async",
                    "Asyncio, Error Handling, Packaging & Testing",
                    ["async/await & Semaphores", "Custom exceptions & logging", "pytest & venv"],
                    "Asyncio lets Python overlap I/O-bound network/LLM calls concurrently while semaphores prevent rate-limit bursts.",
                    "async with sem:\n    return await fetch_one(client, item)",
                    "Build an async batch fetcher bounded by asyncio.Semaphore(5) and write 3 pytest unit tests.",
                    ["When does asyncio help vs multiprocessing in Python (GIL)?", "Why use structured logging over print?"],
                    "Use asyncio for I/O concurrency, multiprocessing for CPU-bound work, and pytest for regression safety.",
                    [
                        q("py-q13", "Asyncio in Python Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/python/asyncio-in-python/", "Understand event loops, coroutines, and asyncio.gather."),
                        q("py-q14", "Python Packaging & Virtual Environments", "Easy", "Python Docs", "https://packaging.python.org/", "Isolate dependencies per project cleanly."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "dsa",
        "nav_label": "DSA",
        "title": "Data Structures & Algorithms",
        "description": "Ordered DSA curriculum from arrays and sliding windows to trees, graphs, heaps, and dynamic programming.",
        "chapters": [
            chapter("dsa-ch1", "Chapter 1: Linear Structures & Binary Search", [
                topic(
                    "dsa-arrays",
                    "Arrays, Hashing & Prefix Sums",
                    ["Prefix sum arrays", "HashMap frequency patterns", "In-place array scans"],
                    "Prefix sums convert O(n) range-sum queries into O(1) lookups; pairing prefix sums with a hashmap solves subarray-sum problems in O(n).",
                    "seen = {0: 1}; pref = ans = 0\nfor x in nums:\n    pref += x; ans += seen.get(pref - k, 0); seen[pref] = seen.get(pref, 0) + 1",
                    "Trace Subarray Sum Equals K on [1, 1, 1] with k=2 by hand.",
                    ["Why initialize seen = {0: 1} in Subarray Sum Equals K?"],
                    "Look for prefix/suffix decomposition or hash complement lookups to drop O(n^2) to O(n).",
                    [
                        q("dsa-q1", "Product of Array Except Self", "Medium", "LeetCode", "https://leetcode.com/problems/product-of-array-except-self/", "Two passes accumulating left and right products in O(1) extra space."),
                        q("dsa-q2", "Longest Consecutive Sequence", "Medium", "LeetCode", "https://leetcode.com/problems/longest-consecutive-sequence/", "Only start counting when (num - 1) is not in the set."),
                        q("dsa-q3", "Subarray Sum Equals K", "Medium", "LeetCode", "https://leetcode.com/problems/subarray-sum-equals-k/", "Count occurrences of (current_prefix - k)."),
                    ],
                ),
                topic(
                    "dsa-pointers",
                    "Two Pointers & Sliding Window",
                    ["Opposite-direction pointers", "Fixed vs variable windows", "Shrinking invariants"],
                    "Sliding windows maintain a valid contiguous subarray by expanding right and shrinking left only while an invariant is violated.",
                    "while invalid:\n    window.remove(s[left]); left += 1",
                    "Solve Longest Substring Without Repeating Characters and dry-run 'abba'.",
                    ["How do you guarantee a variable sliding window is O(n)?"],
                    "Each pointer moves at most N times forward, yielding O(n) total work.",
                    [
                        q("dsa-q4", "Valid Palindrome", "Easy", "LeetCode", "https://leetcode.com/problems/valid-palindrome/", "Skip non-alphanumeric chars from both ends."),
                        q("dsa-q5", "Container With Most Water", "Medium", "LeetCode", "https://leetcode.com/problems/container-with-most-water/", "Always advance the pointer at the shorter wall."),
                        q("dsa-q6", "Longest Substring Without Repeating Characters", "Medium", "LeetCode", "https://leetcode.com/problems/longest-substring-without-repeating-characters/", "Track last_seen index and jump left = max(left, last_seen[c] + 1)."),
                    ],
                ),
                topic(
                    "dsa-bsearch",
                    "Binary Search & Binary Search on Answer",
                    ["Loop invariants lo <= hi", "Rotated sorted arrays", "Monotonic predicate search"],
                    "Whenever a problem asks for 'minimum capacity/speed such that X is feasible', check if feasibility is monotonic and binary search the answer space.",
                    "while lo < hi:\n    mid = (lo + hi) // 2\n    if feasible(mid): hi = mid\n    else: lo = mid + 1",
                    "Code Koko Eating Bananas and verify bounds on [30,11,23,4,20], h=5.",
                    ["How do you avoid infinite loops when using lo = mid vs hi = mid?"],
                    "Define whether the answer lies in [lo, hi] inclusive or [lo, hi) half-open and keep the invariant consistent.",
                    [
                        q("dsa-q7", "Binary Search", "Easy", "LeetCode", "https://leetcode.com/problems/binary-search/", "Standard O(log n) sorted lookup."),
                        q("dsa-q8", "Search in Rotated Sorted Array", "Medium", "LeetCode", "https://leetcode.com/problems/search-in-rotated-sorted-array/", "At least one half [lo..mid] or [mid..hi] is always sorted."),
                        q("dsa-q9", "Koko Eating Bananas", "Medium", "LeetCode", "https://leetcode.com/problems/koko-eating-bananas/", "Binary search eating speed k in [1, max(piles)]."),
                    ],
                ),
                topic(
                    "dsa-stacks",
                    "Stacks, Queues & Linked Lists",
                    ["Valid matching brackets", "Monotonic decreasing stack", "Fast & slow pointers"],
                    "Monotonic stacks find the next greater/smaller element for every position in O(n) amortized time.",
                    "while st and temps[st[-1]] < temps[i]:\n    idx = st.pop(); ans[idx] = i - idx",
                    "Implement Min Stack supporting O(1) push, pop, top, and getMin.",
                    ["Why can monotonic stack find next warmer day in O(n)?"],
                    "Each index enters and leaves the stack at most once.",
                    [
                        q("dsa-q10", "Valid Parentheses", "Easy", "LeetCode", "https://leetcode.com/problems/valid-parentheses/", "Match closing brackets against stack top."),
                        q("dsa-q11", "Daily Temperatures", "Medium", "LeetCode", "https://leetcode.com/problems/daily-temperatures/", "Maintain decreasing stack of unresolved indices."),
                        q("dsa-q12", "Merge Two Sorted Lists", "Easy", "LeetCode", "https://leetcode.com/problems/merge-two-sorted-lists/", "Use a dummy head node to simplify pointer wiring."),
                    ],
                ),
            ]),
            chapter("dsa-ch2", "Chapter 2: Trees, Heaps, Graphs & Dynamic Programming", [
                topic(
                    "dsa-trees",
                    "Trees, BSTs & Tries",
                    ["Pre/In/Post DFS", "Level-order BFS", "BST range invariants", "Trie prefix tree"],
                    "Most tree problems decompose cleanly into recursive DFS returning a value from left/right subtrees or BFS queue by level.",
                    "def dfs(node, lo, hi):\n    if not node: return True\n    return lo < node.val < hi and dfs(node.left, lo, node.val) and dfs(node.right, node.val, hi)",
                    "Implement a Trie with insert, search, and startsWith.",
                    ["Why does in-order traversal of a valid BST produce sorted order?"],
                    "Pass valid bounds (lo, hi) down recursion for BST validation.",
                    [
                        q("dsa-q13", "Maximum Depth of Binary Tree", "Easy", "LeetCode", "https://leetcode.com/problems/maximum-depth-of-binary-tree/", "1 + max(depth(left), depth(right))."),
                        q("dsa-q14", "Binary Tree Level Order Traversal", "Medium", "LeetCode", "https://leetcode.com/problems/binary-tree-level-order-traversal/", "Drain len(queue) nodes per level."),
                        q("dsa-q15", "Validate Binary Search Tree", "Medium", "LeetCode", "https://leetcode.com/problems/validate-binary-search-tree/", "Check strict subtree bounds rather than just immediate children."),
                        q("dsa-q16", "Implement Trie (Prefix Tree)", "Medium", "LeetCode", "https://leetcode.com/problems/implement-trie-prefix-tree/", "Store children dict and is_end boolean per node."),
                    ],
                ),
                topic(
                    "dsa-heaps",
                    "Heaps, Priority Queues & Intervals",
                    ["Min/Max heap in Python", "Two-heap streaming median", "Interval sorting & merging"],
                    "Python's heapq is a min-heap; negate values for a max-heap. Sort intervals by start time before merging.",
                    "heapq.heappush(lo, -num)\nheapq.heappush(hi, -heapq.heappop(lo))",
                    "Implement Merge Intervals and Find Median from Data Stream.",
                    ["Complexity of building a heap from N items with heapify? (O(N))"],
                    "Use heaps for Top-K, streaming quantiles, and event scheduling.",
                    [
                        q("dsa-q17", "Kth Largest Element in an Array", "Medium", "LeetCode", "https://leetcode.com/problems/kth-largest-element-in-an-array/", "Keep a min-heap of size K."),
                        q("dsa-q18", "Merge Intervals", "Medium", "LeetCode", "https://leetcode.com/problems/merge-intervals/", "Sort by start and merge when cur_start <= prev_end."),
                        q("dsa-q19", "Find Median from Data Stream", "Hard", "LeetCode", "https://leetcode.com/problems/find-median-from-data-stream/", "Balance max-heap lo and min-heap hi within size diff <= 1."),
                    ],
                ),
                topic(
                    "dsa-graphs",
                    "Graphs: BFS, DFS, Topological Sort & Shortest Paths",
                    ["Adjacency lists", "Cycle detection", "Kahn's topo sort", "Dijkstra algorithm"],
                    "Use BFS for unweighted shortest paths, Kahn's in-degree queue for DAG dependency ordering, and Dijkstra for non-negative weighted graphs.",
                    "while q:\n    u = q.popleft()\n    for v in adj[u]:\n        indeg[v] -= 1\n        if indeg[v] == 0: q.append(v)",
                    "Solve Number of Islands and Course Schedule.",
                    ["Why does Dijkstra fail with negative edge weights?"],
                    "Always track visited nodes to prevent infinite loops on cyclic graphs.",
                    [
                        q("dsa-q20", "Number of Islands", "Medium", "LeetCode", "https://leetcode.com/problems/number-of-islands/", "Sink connected '1' cells via BFS/DFS."),
                        q("dsa-q21", "Course Schedule", "Medium", "LeetCode", "https://leetcode.com/problems/course-schedule/", "Verify Kahn's topological sort processes all V nodes."),
                        q("dsa-q22", "Network Delay Time", "Medium", "LeetCode", "https://leetcode.com/problems/network-delay-time/", "Run Dijkstra from source k and take max distance."),
                    ],
                ),
                topic(
                    "dsa-dp",
                    "Dynamic Programming & Greedy",
                    ["State definition & recurrence", "Top-down memo vs bottom-up", "1D/2D DP"],
                    "Every DP solution starts by clearly defining what dp[i] or dp[i][j] means, the base cases, and the transition from smaller subproblems.",
                    "dp = [0] * (amount + 1)\nfor c in coins: ...",
                    "Solve House Robber, Coin Change, and Edit Distance.",
                    ["When does greedy fail where DP succeeds (e.g., canonical vs arbitrary coins)?"],
                    "Write the recurrence first, verify small examples, then optimize space if only the previous row is needed.",
                    [
                        q("dsa-q23", "House Robber", "Medium", "LeetCode", "https://leetcode.com/problems/house-robber/", "dp[i] = max(dp[i-1], dp[i-2] + nums[i])."),
                        q("dsa-q24", "Coin Change", "Medium", "LeetCode", "https://leetcode.com/problems/coin-change/", "Min coins to form amount x: 1 + min(dp[x - c])."),
                        q("dsa-q25", "Edit Distance", "Medium", "LeetCode", "https://leetcode.com/problems/edit-distance/", "2D DP over insert, delete, replace operations."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "sql",
        "nav_label": "SQL",
        "title": "SQL & Databases",
        "description": "From SQLBolt fundamentals and joins to CTEs, window functions, retention cohorts, and query optimization.",
        "chapters": [
            chapter("sql-ch1", "Chapter 1: Core Queries, Joins & Aggregations", [
                topic(
                    "sql-basics",
                    "SELECT, Filtering, Execution Order & Aggregations",
                    ["Logical execution order", "WHERE vs HAVING", "GROUP BY", "CASE WHEN"],
                    "SQL executes FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT. Use CASE WHEN inside SUM/AVG for pivot-style metrics.",
                    "SELECT SUM(CASE WHEN state='approved' THEN 1 ELSE 0 END) AS approved_cnt FROM Transactions;",
                    "Complete SQLBolt Lessons 1–5 and 10–12.",
                    ["Why can't SELECT column aliases be referenced in WHERE?"],
                    "Filter raw rows with WHERE and post-aggregation groups with HAVING.",
                    [
                        q("sql-q1", "SQLBolt Lessons 1–5 (SELECT, WHERE, Sorting)", "Easy", "SQLBolt", "https://sqlbolt.com/lesson/select_queries_introduction", "Interactive browser lessons covering filtering and ordering."),
                        q("sql-q2", "Recyclable and Low Fat Products", "Easy", "LeetCode", "https://leetcode.com/problems/recyclable-and-low-fat-products/", "Combine boolean predicates in WHERE."),
                        q("sql-q3", "Monthly Transactions I (CASE WHEN Aggregation)", "Medium", "LeetCode", "https://leetcode.com/problems/monthly-transactions-i/", "Group by month and country with conditional sums."),
                    ],
                ),
                topic(
                    "sql-joins",
                    "JOINs, Self-Joins, Anti-Joins & NULL Semantics",
                    ["INNER vs LEFT JOIN", "Self-joins", "LEFT JOIN ... WHERE IS NULL", "Three-valued NULL logic"],
                    "Always prefer LEFT JOIN ... WHERE right.key IS NULL or NOT EXISTS over NOT IN when NULLs may exist in the subquery.",
                    "SELECT c.name FROM Customers c LEFT JOIN Orders o ON c.id = o.customerId WHERE o.id IS NULL;",
                    "Complete SQLBolt Lessons 6–8 on multi-table joins and NULLs.",
                    ["Why can `WHERE col NOT IN (SELECT ...)` unexpectedly return 0 rows?"],
                    "Remember NULL = NULL evaluates to UNKNOWN, not TRUE; use IS NULL / COALESCE.",
                    [
                        q("sql-q4", "SQLBolt Lessons 6–8 (JOINs & NULLs)", "Easy", "SQLBolt", "https://sqlbolt.com/lesson/select_queries_with_joins", "Practice INNER, LEFT, and NULL filtering."),
                        q("sql-q5", "Customers Who Never Order (Anti-Join)", "Easy", "LeetCode", "https://leetcode.com/problems/customers-who-never-order/", "LEFT JOIN and filter where order id IS NULL."),
                        q("sql-q6", "Rising Temperature (Self-Join on Date)", "Easy", "LeetCode", "https://leetcode.com/problems/rising-temperature/", "Join Weather w1 and w2 on DATEDIFF(w1.recordDate, w2.recordDate) = 1."),
                        q("sql-q7", "Confirmation Rate (LEFT JOIN + AVG)", "Medium", "LeetCode", "https://leetcode.com/problems/confirmation-rate/", "Keep users with zero confirmations via LEFT JOIN."),
                    ],
                ),
            ]),
            chapter("sql-ch2", "Chapter 2: CTEs, Window Functions & Optimization", [
                topic(
                    "sql-ctes",
                    "Subqueries, CTEs & Recursive SQL",
                    ["WITH CTEs", "Chained transformations", "WITH RECURSIVE graph/hierarchy"],
                    "CTEs break multi-step analytical queries into readable named stages; WITH RECURSIVE traverses trees, org charts, and transaction graphs inside the DB.",
                    "WITH first_order AS (\n  SELECT customer_id, MIN(order_date) AS dt FROM Delivery GROUP BY customer_id\n)\nSELECT ...;",
                    "Write a recursive CTE generating dates 1..30 or traversing an employee manager tree.",
                    ["When do CTEs improve readability vs hurt older optimizer versions (materialization)?"],
                    "Use CTEs to separate grain changes cleanly before final aggregation.",
                    [
                        q("sql-q8", "SQLBolt Subqueries & CTE Guide", "Medium", "SQLBolt", "https://sqlbolt.com/topic/subqueries", "Understand correlated vs non-correlated subqueries."),
                        q("sql-q9", "Immediate Food Delivery II", "Medium", "LeetCode", "https://leetcode.com/problems/immediate-food-delivery-ii/", "Identify each customer's earliest order date first."),
                        q("sql-q10", "Product Sales Analysis III", "Medium", "LeetCode", "https://leetcode.com/problems/product-sales-analysis-iii/", "Find MIN(year) per product_id via CTE or tuple IN."),
                    ],
                ),
                topic(
                    "sql-windows",
                    "Window Functions: RANK, LAG/LEAD & Moving Frames",
                    ["ROW_NUMBER vs RANK vs DENSE_RANK", "PARTITION BY & ORDER BY", "LAG/LEAD", "ROWS BETWEEN"],
                    "Window functions compute values across a related set of rows WITHOUT collapsing rows like GROUP BY does.",
                    "DENSE_RANK() OVER (PARTITION BY departmentId ORDER BY salary DESC)",
                    "Solve Nth Highest Salary, Department Top Three Salaries, and Restaurant Growth.",
                    ["Difference between ROWS BETWEEN 6 PRECEDING AND CURRENT ROW vs RANGE?"],
                    "Use DENSE_RANK for Top-N unique values per group and LAG/LEAD for sequential comparisons.",
                    [
                        q("sql-q11", "Nth Highest Salary", "Medium", "LeetCode", "https://leetcode.com/problems/nth-highest-salary/", "Rank distinct salaries via DENSE_RANK()."),
                        q("sql-q12", "Department Top Three Salaries", "Hard", "LeetCode", "https://leetcode.com/problems/department-top-three-salaries/", "Partition by departmentId and keep DENSE_RANK <= 3."),
                        q("sql-q13", "Consecutive Numbers (LAG)", "Medium", "LeetCode", "https://leetcode.com/problems/consecutive-numbers/", "Check num == LAG(num, 1) AND num == LAG(num, 2)."),
                        q("sql-q14", "Restaurant Growth (7-Day Rolling Window)", "Medium", "LeetCode", "https://leetcode.com/problems/restaurant-growth/", "Aggregate by day first, then sum over 6 preceding days."),
                        q("sql-q15", "Last Person to Fit in the Bus", "Medium", "LeetCode", "https://leetcode.com/problems/last-person-to-fit-in-the-bus/", "Running SUM(weight) OVER (ORDER BY turn) <= 1000."),
                    ],
                ),
                topic(
                    "sql-analytics",
                    "Retention Cohorts, Funnels & Gaps-and-Islands",
                    ["Day-N retention", "Sessionization", "id - ROW_NUMBER() islands"],
                    "Subtracting ROW_NUMBER() from an increasing sequence creates a constant group key for consecutive runs (gaps-and-islands).",
                    "id - ROW_NUMBER() OVER (ORDER BY id) AS island_grp",
                    "Write both a Day-1 retention query and a consecutive streak query.",
                    ["How do you sessionize clickstreams with a 30-minute inactivity timeout in SQL?"],
                    "Use LAG() to flag session starts, then cumulative SUM(is_new_session) to assign session IDs.",
                    [
                        q("sql-q16", "Game Play Analysis IV (Retention)", "Medium", "LeetCode", "https://leetcode.com/problems/game-play-analysis-iv/", "Join first_login + 1 day back to Activity."),
                        q("sql-q17", "Human Traffic of Stadium (Gaps & Islands)", "Hard", "LeetCode", "https://leetcode.com/problems/human-traffic-of-stadium/", "Group by id - ROW_NUMBER() and filter island count >= 3."),
                        q("sql-q18", "Trips and Users", "Hard", "LeetCode", "https://leetcode.com/problems/trips-and-users/", "Double join Users for client/driver unbanned filtering."),
                    ],
                ),
                topic(
                    "sql-perf",
                    "Indexing, Normalization, ACID & Query Plans",
                    ["B-Tree & composite indexes", "Leftmost prefix rule", "EXPLAIN ANALYZE", "1NF-3NF vs Star Schema"],
                    "Indexes speed up selective reads and joins using B-Trees at the cost of extra write overhead. Composite index (a, b) serves queries on (a) and (a, b), not (b) alone.",
                    "CREATE INDEX idx_orders_cust_dt ON Orders(customer_id, order_date);",
                    "Complete the W3Schools SQL Quiz and review EXPLAIN plans for a slow join.",
                    ["Why does a function on an indexed column like WHERE YEAR(dt) = 2026 disable index usage?"],
                    "Keep predicates sargable (`dt >= '2026-01-01'`) and design indexes around filter + join + sort columns.",
                    [
                        q("sql-q19", "W3Schools SQL Create Index Guide", "Easy", "W3Schools", "https://www.w3schools.com/sql/sql_create_index.asp", "Learn single-column and composite index syntax."),
                        q("sql-q20", "W3Schools Full SQL Quiz", "Medium", "W3Schools", "https://www.w3schools.com/sql/sql_quiz.asp", "Test core SQL syntax, joins, constraints, and aggregates."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "linear_algebra",
        "nav_label": "Linear Algebra",
        "title": "Linear Algebra",
        "description": "Vectors, matrices, rank, eigenvalues, SVD, and geometric intuition powering ML, PCA, and Transformers.",
        "chapters": [
            chapter("la-ch1", "Chapter 1: Vectors, Spaces & Matrix Operations", [
                topic(
                    "math-vec",
                    "Vectors, Norms, Dot Products & Projections",
                    ["L1/L2 norms", "Cosine similarity", "Orthogonal projections", "Span & linear independence"],
                    "The dot product a·b = ||a|| ||b|| cos(theta) measures alignment; cosine similarity divides out magnitude and drives semantic search & embeddings.",
                    "proj_b(a) = ((a @ b) / (b @ b)) * b",
                    "Prove Cauchy-Schwarz intuition and implement orthogonal vector projection in NumPy.",
                    ["When do L2 distance and cosine similarity induce the same nearest-neighbor ranking? (Unit-normalized vectors)"],
                    "Cosine similarity compares direction; L2 compares both direction and magnitude.",
                    [
                        q("la-q1", "Linear Algebra Vectors & Spaces", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/engineering-mathematics/linear-algebra/", "Review vector spaces, basis, and rank fundamentals."),
                        q("la-q2", "Cosine Similarity Formula & Calculation", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/nlp/cosine-similarity/", "Practice dot product normalized by L2 norms."),
                    ],
                ),
                topic(
                    "math-mat",
                    "Matrices, Rank, Inverses & Linear Systems",
                    ["Matrix multiplication as linear maps", "Column space & null space", "Rank & invertibility", "Pseudo-inverse"],
                    "A matrix A transforms vectors; rank(A) is the dimension of its column space. In OLS (X^T X)^{-1} X^T y, collinearity makes X^T X singular unless regularized.",
                    "beta = np.linalg.pinv(X) @ y",
                    "Solve an overdetermined system using np.linalg.lstsq vs Ridge normal equations.",
                    ["What happens geometrically when a feature matrix is rank-deficient?"],
                    "Use SVD/pinv or Ridge regularization instead of raw matrix inversion.",
                    [
                        q("la-q3", "Matrices & Linear Transformations", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/engineering-mathematics/matrices/", "Review transpose, determinant, inverse, and rank."),
                    ],
                ),
            ]),
            chapter("la-ch2", "Chapter 2: Eigendecomposition & SVD", [
                topic(
                    "math-svd",
                    "Eigenvalues, Eigenvectors, PCA & SVD",
                    ["A v = lambda v", "Symmetric spectral theorem", "X = U Sigma V^T", "Low-rank LoRA intuition"],
                    "Any real matrix factors as X = U Sigma V^T via SVD. PCA projects centered data onto top-k right singular vectors V, and LoRA constrains weight updates to low-rank B A.",
                    "U, S, Vt = np.linalg.svd(X - X.mean(0), full_matrices=False)",
                    "Reconstruct an image/matrix using only top-10 singular values and inspect Frobenius error.",
                    ["Why compute PCA via SVD of X instead of eigendecomposition of X^T X?"],
                    "SVD avoids squaring the condition number and works cleanly when d > n.",
                    [
                        q("la-q4", "Singular Value Decomposition (SVD)", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/singular-value-decomposition-svd/", "Understand U, Sigma, V^T and dimensionality reduction."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "calculus",
        "nav_label": "Calculus",
        "title": "Calculus & Optimization",
        "description": "Multivariable derivatives, chain rule, Jacobians/Hessians, convexity, and gradient-based optimization.",
        "chapters": [
            chapter("calc-ch1", "Chapter 1: Multivariable Derivatives & Backprop", [
                topic(
                    "math-calc",
                    "Partial Derivatives, Gradients, Jacobians & Chain Rule",
                    ["Directional derivative", "Jacobian matrix", "Hessian curvature", "Reverse-mode autodiff"],
                    "The gradient points in the direction of steepest ascent; backpropagation applies the multivariable chain rule backward through a computation graph in O(1) pass.",
                    "dL/dW = (dL/dz) @ x.T",
                    "Derive the gradient of MSE and Binary Cross-Entropy with respect to logits z.",
                    ["Why does reverse-mode autodiff scale better than forward-mode for neural networks? (Many parameters, scalar loss)"],
                    "Track matrix shapes at every layer so dL/dW always matches W's shape.",
                    [
                        q("calc-q1", "Calculus for Machine Learning", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/calculus-for-machine-learning/", "Review partial derivatives, gradients, and chain rule."),
                    ],
                ),
            ]),
            chapter("calc-ch2", "Chapter 2: Convexity & Gradient Optimization", [
                topic(
                    "math-opt",
                    "Convexity, Saddle Points & Gradient Descent Variants",
                    ["Convex sets & functions", "Learning rate & momentum", "Adam / AdamW", "Lagrange multipliers"],
                    "Convex problems (Linear/Logistic Regression) have a unique global minimum; deep nets are non-convex where AdamW + cosine schedules navigate saddle points smoothly.",
                    "theta = theta - lr * m_hat / (sqrt(v_hat) + eps)",
                    "Implement GD, Momentum, and Adam on f(x, y) = x^2 + 10*y^2 and compare trajectories.",
                    ["How does AdamW differ from Adam with L2 regularization?"],
                    "AdamW decouples weight decay from adaptive gradient scaling.",
                    [
                        q("calc-q2", "Gradient Descent and Its Variants", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/gradient-descent-algorithm-and-its-variants/", "Compare Batch GD, SGD, Mini-batch, Momentum, RMSprop, and Adam."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "probability",
        "nav_label": "Probability",
        "title": "Probability",
        "description": "Probability axioms, Bayes' theorem, discrete/continuous distributions, expectation, and information theory.",
        "chapters": [
            chapter("prob-ch1", "Chapter 1: Core Probability & Distributions", [
                topic(
                    "st-prob",
                    "Axioms, Conditional Probability & Bayes' Theorem",
                    ["Sample spaces & independence", "Law of total probability", "Bayes posterior updates"],
                    "Bayes' theorem updates prior beliefs with likelihood evidence. Low base rates mean even accurate tests can produce high false-positive rates.",
                    "P(D|+) = P(+|D)P(D) / (P(+|D)P(D) + P(+|~D)P(~D))",
                    "Solve the 1% prevalence medical/fraud test problem by hand and in Python.",
                    ["Difference between mutually exclusive and independent events?"],
                    "Always anchor posterior probabilities against the base-rate prior.",
                    [
                        q("prob-q1", "Bayes' Theorem & False-Positive Analysis", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/engineering-mathematics/bayes-theorem/", "Practice posterior updates with base rates."),
                    ],
                ),
                topic(
                    "st-dist",
                    "Random Variables, Expectation & Key Distributions",
                    ["Bernoulli, Binomial, Poisson", "Gaussian, Exponential, Beta", "Variance & Covariance"],
                    "Bernoulli models binary outcomes, Poisson models rare arrival counts per interval, and Gaussian emerges via sums of independent effects.",
                    "Var(aX + bY) = a^2 Var(X) + b^2 Var(Y) + 2ab Cov(X,Y)",
                    "Simulate 10,000 Binomial draws and compare mean/variance to theoretical np and np(1-p).",
                    ["When does a Binomial distribution approximate a Poisson distribution?"],
                    "Remember E[X+Y] = E[X]+E[Y] always, even when dependent.",
                    [
                        q("prob-q2", "Probability Distributions Overview", "Easy", "W3Schools", "https://www.w3schools.com/statistics/", "Review discrete and continuous distributions."),
                    ],
                ),
            ]),
            chapter("prob-ch2", "Chapter 2: Likelihood & Information Theory", [
                topic(
                    "st-mle",
                    "MLE, MAP, Entropy & KL Divergence",
                    ["Maximum likelihood estimation", "MAP with priors", "Cross-entropy & KL divergence"],
                    "Maximizing Gaussian log-likelihood recovers MSE; maximizing Bernoulli log-likelihood recovers binary cross-entropy. Adding a Gaussian prior gives L2 regularization (MAP).",
                    "KL(P || Q) = sum P(x) log(P(x) / Q(x)) >= 0",
                    "Derive why MSE is MLE under Gaussian noise and L2 is MAP under a Gaussian prior.",
                    ["Why is cross-entropy equal to H(P) + KL(P||Q)?"],
                    "Minimizing cross-entropy minimizes KL divergence from the true label distribution.",
                    [
                        q("prob-q3", "Maximum Likelihood Estimation Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/maximum-likelihood-estimation/", "Understand likelihood vs log-likelihood optimization."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "statistics",
        "nav_label": "Statistics",
        "title": "Statistics & Experimentation",
        "description": "Sampling theory, CLT, confidence intervals, hypothesis testing, and rigorous A/B experimentation.",
        "chapters": [
            chapter("stat-ch1", "Chapter 1: Inference & Sampling", [
                topic(
                    "st-clt",
                    "Sampling, Central Limit Theorem & Confidence Intervals",
                    ["Standard error sigma/sqrt(n)", "Central Limit Theorem", "Confidence interval interpretation", "Bootstrap"],
                    "The sample mean of i.i.d. variables approaches Normal(mu, sigma^2/n) regardless of underlying skew as n grows, enabling confidence intervals and hypothesis tests.",
                    "CI_95 = x_bar +/- 1.96 * (s / sqrt(n))",
                    "Use bootstrap resampling (1000 iterations) in Python to compute a 95% CI for a skewed median.",
                    ["Correct frequentist interpretation of a 95% confidence interval?"],
                    "Standard error shrinks with 1/sqrt(n): 4x sample size halves the error bar.",
                    [
                        q("stat-q1", "Central Limit Theorem Guide", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/maths/central-limit-theorem/", "Understand sampling distribution normality."),
                    ],
                ),
            ]),
            chapter("stat-ch2", "Chapter 2: Hypothesis & A/B Testing", [
                topic(
                    "st-ab",
                    "Hypothesis Testing, Power & A/B Experimentation",
                    ["p-value & Type I/II errors", "Sample size & MDE", "Peeking & SRM", "Network effects"],
                    "A p-value is P(data >= observed | H0 true), NOT P(H0 true). Always pre-commit sample size via power (80%) and alpha (5%), and check Sample Ratio Mismatch (SRM).",
                    "n_per_group ≈ 16 * sigma^2 / MDE^2 (rule of thumb for 80% power, alpha=0.05)",
                    "Compute required sample size for +1.5% lift from 10% baseline conversion using scipy/statsmodels.",
                    ["Why is stopping an A/B test as soon as p < 0.05 invalid?", "How do you diagnose Sample Ratio Mismatch?"],
                    "Check randomization balance (SRM), guardrails, and long-term novelty effects before shipping.",
                    [
                        q("stat-q2", "A/B Testing in Data Science", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/data-science/a-b-testing-in-data-science/", "Learn hypothesis framing, power, and A/B pitfalls."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "data_analysis",
        "nav_label": "Data Analysis",
        "title": "Data Analysis & Visualization",
        "description": "Pandas mastery, missing-data reasoning, clean visualization, and structured EDA storytelling.",
        "chapters": [
            chapter("da-ch1", "Chapter 1: Wrangling & Cleaning", [
                topic(
                    "da-pandas",
                    "Pandas Indexing, GroupBy, Merge & Reshaping",
                    ["loc vs iloc", "groupby-agg-transform", "merge/join", "pivot_table & melt"],
                    "Use `.transform()` to broadcast group aggregates back onto original rows without collapsing grain, and always validate merge cardinality (`validate='many_to_one'`).",
                    "df['dept_avg'] = df.groupby('dept')['salary'].transform('mean')",
                    "Compute monthly customer retention and cohort spend using Pandas groupby and merge.",
                    ["Difference between groupby.agg() and groupby.transform()?"],
                    "Always check row counts before and after merges to catch accidental many-to-many explosions.",
                    [
                        q("da-q1", "W3Schools Pandas Tutorial & Quiz", "Easy", "W3Schools", "https://www.w3schools.com/python/pandas/default.asp", "Practice DataFrames, cleaning, and correlations."),
                    ],
                ),
                topic(
                    "da-clean",
                    "Missing Data, Outliers & Data Quality",
                    ["MCAR / MAR / MNAR", "Missingness indicators", "Winsorization vs domain bounds"],
                    "Never drop or impute blindly: missingness itself can be predictive (MNAR), and imputing before train/test split leaks test statistics.",
                    "df['income_missing'] = df['income'].isna().astype(int)",
                    "Audit a messy Kaggle dataset for nulls, duplicate IDs, and impossible values.",
                    ["When should missing values be preserved as a separate indicator or category?"],
                    "Inspect why data is missing before choosing median, group-wise, or model-based imputation.",
                    [
                        q("da-q2", "Kaggle Data Cleaning Micro-Course", "Easy", "Kaggle", "https://www.kaggle.com/learn/data-cleaning", "Hands-on handling of nulls, scaling, and parsing."),
                    ],
                ),
            ]),
            chapter("da-ch2", "Chapter 2: Visualization & EDA Storytelling", [
                topic(
                    "da-viz",
                    "Matplotlib, Seaborn & Honest Chart Design",
                    ["Histograms/KDE/ECDF", "Box/Violin plots", "Avoiding axis distortion"],
                    "Match chart type to question: distributions (hist/ECDF), comparisons (sorted bar), trends (line), relationships (scatter with alpha).",
                    "sns.histplot(data=df, x='amount', hue='is_fraud', log_scale=True)",
                    "Create a 4-panel EDA figure summarizing a dataset's target, top drivers, and anomalies.",
                    ["When does a bar chart mislead compared to an ECDF or box plot?"],
                    "Label axes clearly with units and never hide sample sizes.",
                    [
                        q("da-q3", "Kaggle Data Visualization Course", "Easy", "Kaggle", "https://www.kaggle.com/learn/data-visualization", "Build clear line, bar, scatter, and distribution charts."),
                    ],
                ),
                topic(
                    "da-eda",
                    "Structured EDA & Simpson's Paradox",
                    ["Univariate -> Bivariate -> Segment", "Simpson's paradox", "Actionable insights"],
                    "Aggregate averages can invert subgroup trends when group mix differs (Simpson's Paradox). Always slice by key confounders.",
                    "df.groupby(['device', 'variant'])['converted'].agg(['count', 'mean'])",
                    "Run an end-to-end EDA on a Kaggle dataset and write 3 concrete product recommendations.",
                    ["Explain Simpson's Paradox with a real product conversion example."],
                    "Segment metrics by platform, cohort, and user tenure before drawing conclusions.",
                    [
                        q("da-q4", "Explore Open Kaggle Datasets for EDA", "Medium", "Kaggle", "https://www.kaggle.com/datasets", "Pick a tabular dataset and write a full reproducible EDA."),
                    ],
                ),
            ]),
        ],
    },
    {
        "id": "ml",
        "nav_label": "Machine Learning",
        "title": "Machine Learning",
        "description": "All 30 essential Machine Learning topics organized sequentially from core foundations and algorithms to evaluation and deployment.",
        "chapters": [
            chapter("ml-ch1", "Chapter 1: Foundations & Linear Models", [
                topic("ml-01", "1. Introduction to ML", ["Problem framing", "ML lifecycle", "Baselines"], "Always define the business metric, prediction unit, and simple heuristic baseline before training complex models.", "dummy_pred = np.full_like(y_test, y_train.mean())", "Frame 3 real problems into inputs, target, metric, and baseline.", ["When is a rule-based heuristic better than ML?"], "Start simple; complexity must earn its keep.", [q("ml-q1", "W3Schools Machine Learning Intro", "Easy", "W3Schools", "https://www.w3schools.com/python/python_ml_getting_started.asp", "Understand core ML workflow and data types.")]),
                topic("ml-02", "2. Supervised Learning", ["Classification vs regression", "Loss functions", "Train/Val/Test split"], "Supervised learning maps features X to known labels y by minimizing a differentiable or tree-based loss on unseen validation data.", "X_tr, X_te, y_tr, y_te = train_test_split(X, y, stratify=y)", "Compare regression vs classification pipelines on Scikit-Learn toy datasets.", ["Why never tune hyperparameters on the test set?"], "Keep the test set strictly locked until final evaluation.", [q("ml-q2", "Supervised vs Unsupervised Learning", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/supervised-unsupervised-learning/", "Contrast labeled prediction vs structure discovery.")]),
                topic("ml-03", "3. Unsupervised Learning", ["Clustering & embeddings", "Density estimation", "Validation without labels"], "Unsupervised methods uncover latent structure, segments, or anomalies when labels are unavailable or expensive.", "clusters = KMeans(n_clusters=4).fit_predict(X_scaled)", "Segment customers using scaled behavioral features.", ["How do you validate unsupervised clusters without ground-truth labels?"], "Use silhouette score, stability across seeds, and downstream business utility.", [q("ml-q3", "Unsupervised Learning Overview", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/unsupervised-learning/", "Review clustering and dimensionality reduction.")]),
                topic("ml-04", "4. Linear Regression", ["OLS closed form", "Residuals & assumptions", "Multicollinearity & VIF"], "Linear regression predicts y = X w + b minimizing squared error. Correlated features destabilize w without affecting predictions unless regularized.", "w = np.linalg.pinv(X_b) @ y", "Implement OLS from scratch and inspect residual plots.", ["What happens to OLS coefficients when two features are 99% correlated?"], "Check residual homoscedasticity and scale/regularize correlated inputs.", [q("ml-q4", "Linear Regression in Python", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/linear-regression-python-implementation/", "Implement and evaluate OLS regression.")]),
                topic("ml-05", "5. Logistic Regression", ["Sigmoid & log-odds", "Binary cross-entropy", "Multiclass softmax"], "Logistic regression models P(y=1|x) = sigmoid(w·x+b) via convex log-loss; weights represent log-odds shifts per unit feature.", "dw = (X.T @ (p - y)) / len(y)", "Implement Logistic Regression gradient descent in NumPy.", ["Why can't we train Logistic Regression with MSE loss? (Non-convex + flat gradients)"], "Convex log-loss guarantees a global optimum and calibrated probabilities.", [q("ml-q5", "Logistic Regression from Scratch", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/implementation-of-logistic-regression-from-scratch-using-python/", "Code sigmoid, log-loss, and gradient updates.")]),
            ]),
            chapter("ml-ch2", "Chapter 2: Classical Algorithms & Ensembles", [
                topic("ml-06", "6. Decision Trees", ["Gini vs Entropy", "Information gain", "Depth & pruning"], "Trees greedily split features maximizing purity gain. Unconstrained trees memorize training data, requiring max_depth or min_samples_leaf pruning.", "Gini = 1 - sum(p_k^2)", "Compute Gini impurity of a split manually and inspect tree rules.", ["Do decision trees require feature scaling? (No, splits are rank-invariant)"], "Control variance with max_depth and min_samples_leaf.", [q("ml-q6", "Decision Tree Implementation", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/decision-tree-implementation-in-python/", "Build and prune a CART decision tree.")]),
                topic("ml-07", "7. Random Forest", ["Bootstrap bagging", "Feature subsampling", "OOB error"], "Random Forest averages many deep decorrelated trees trained on bootstrap samples and random feature subsets, slashing variance.", "RandomForestClassifier(n_estimators=200, max_features='sqrt', oob_score=True)", "Compare single Decision Tree vs Random Forest variance on CV.", ["Why does random feature subsampling at each split make Random Forest stronger than plain bagging?"], "Decorrelating trees makes averaging dramatically reduce variance.", [q("ml-q7", "Random Forest Algorithm", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/random-forest-algorithm-in-machine-learning/", "Understand bagging, OOB error, and feature importance.")]),
                topic("ml-08", "8. SVM", ["Maximum margin", "Hinge loss", "RBF kernel & C/gamma"], "SVMs maximize the margin between classes; the kernel trick computes high-dimensional dot products implicitly (e.g. RBF).", "Pipeline([('scaler', StandardScaler()), ('svc', SVC(kernel='rbf', C=1.0))])", "Visualize how C and gamma alter RBF decision boundaries.", ["Why must features be scaled before fitting an RBF SVM?"], "Always scale features; large C reduces margin tolerance and risks overfitting.", [q("ml-q8", "Support Vector Machine Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/support-vector-machine-algorithm/", "Review margin maximization and kernels.")]),
                topic("ml-09", "9. KNN", ["Distance metrics", "Curse of dimensionality", "Scaling sensitivity"], "KNN predicts from the K closest training points; high dimensions make all pairwise distances nearly equal, degrading accuracy without scaling or reduction.", "Pipeline([('scaler', StandardScaler()), ('knn', KNeighborsClassifier(n_neighbors=7))])", "Plot CV error vs K from 1 to 31.", ["Why does KNN suffer in 500 dimensions?"], "Scale features, tune odd K, and watch inference latency O(ND).", [q("ml-q9", "K-Nearest Neighbors Guide", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/k-nearest-neighbours/", "Practice distance metrics and K selection.")]),
                topic("ml-10", "10. Naive Bayes", ["Conditional independence", "Laplace smoothing", "Text baselines"], "Naive Bayes applies Bayes' theorem assuming features are conditionally independent given the class; fast and surprisingly strong on sparse text.", "MultinomialNB(alpha=1.0)", "Build a fast spam/sentiment baseline using TF-IDF + MultinomialNB.", ["Why add Laplace smoothing alpha=1? (Prevents zero-probability multiplication collapse)"], "Great fast baseline for high-dimensional NLP classification.", [q("ml-q10", "Naive Bayes Classifiers", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/naive-bayes-classifiers/", "Understand Gaussian vs Multinomial Naive Bayes.")]),
                topic("ml-11", "11. Gradient Boosting", ["Sequential residual fitting", "Shrinkage learning rate", "Loss flexibility"], "Gradient boosting fits shallow trees sequentially to the negative gradient of the loss, reducing bias step-by-step.", "GradientBoostingClassifier(learning_rate=0.05, max_depth=3)", "Plot train vs val loss across boosting iterations.", ["Contrast how Random Forest and Gradient Boosting reduce error (variance vs bias)."], "Use low learning_rate with early stopping on validation loss.", [q("ml-q11", "Gradient Boosting in ML", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/ml-gradient-boosting/", "Trace sequential residual trees.")]),
                topic("ml-12", "12. XGBoost", ["2nd-order Taylor loss", "L1/L2 leaf regularization", "Sparsity-aware splits"], "XGBoost optimizes a second-order Taylor approximation of any differentiable loss with explicit L1/L2 penalties on leaf weights.", "XGBClassifier(n_estimators=500, learning_rate=0.05, max_depth=5, subsample=0.8)", "Train XGBoost with early_stopping_rounds on a tabular dataset.", ["How does XGBoost handle missing values natively? (Learns default split direction)"], "Strong default for medium/large tabular datasets.", [q("ml-q12", "XGBoost Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/xgboost/", "Review regularized gradient boosting.")]),
                topic("ml-13", "13. LightGBM", ["Histogram binning", "Leaf-wise growth", "GOSS & EFB"], "LightGBM grows trees leaf-wise using histogram-binned features, training far faster on large datasets; cap num_leaves to prevent overfitting.", "LGBMClassifier(num_leaves=31, min_child_samples=30)", "Benchmark LightGBM vs XGBoost speed and accuracy.", ["Why can leaf-wise growth overfit small datasets faster than depth-wise growth?"], "Tune num_leaves and min_child_samples together.", [q("ml-q13", "LightGBM Overview", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/lightgbm-light-gradient-boosting-machine/", "Understand histogram binning and leaf-wise splits.")]),
                topic("ml-14", "14. CatBoost", ["Ordered boosting", "Ordered target statistics", "Oblivious trees"], "CatBoost excels when tables have high-cardinality categorical columns by computing target encodings sequentially without target leakage.", "CatBoostClassifier(cat_features=cat_cols, verbose=0)", "Train CatBoost directly on raw categorical columns without manual one-hot encoding.", ["How does CatBoost prevent prediction shift / target leakage?"], "Top choice for categorical-heavy tabular problems.", [q("ml-q14", "CatBoost Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/catboost-ml/", "Understand ordered boosting and oblivious trees.")]),
                topic("ml-24", "24. Ensemble Learning", ["Voting, Bagging, Stacking", "Out-of-fold meta-features", "Model diversity"], "Stacking trains a meta-learner on out-of-fold predictions of diverse base models (e.g., GBDT + Ridge + Neural Net).", "StackingClassifier(estimators=[('rf', rf), ('lgb', lgb)], final_estimator=LogisticRegression())", "Combine 2–3 diverse models and verify CV beats the single best model.", ["Why must base-model features for stacking be out-of-fold?"], "Ensembling works best when base errors are uncorrelated.", [q("ml-q24", "Ensemble Learning Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/ensemble-methods-in-python/", "Contrast bagging, boosting, and stacking.")]),
            ]),
            chapter("ml-ch3", "Chapter 3: Unsupervised, Feature Work, Evaluation & Production", [
                topic("ml-15", "15. Clustering", ["K-Means & k-means++", "DBSCAN density", "Hierarchical & Silhouette"], "K-Means assumes spherical equal-size clusters and needs scaling; DBSCAN finds arbitrary shapes and labels noise.", "silhouette_score(X_scaled, labels)", "Implement K-Means in NumPy and compare with DBSCAN on moon-shaped data.", ["Why does K-Means fail on non-convex or differing-density clusters?"], "Always scale features before distance-based clustering.", [q("ml-q15", "K-Means Clustering Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/k-means-clustering-introduction/", "Practice centroid updates and elbow/silhouette selection.")]),
                topic("ml-16", "16. PCA", ["Covariance projection", "Explained variance ratio", "t-SNE / UMAP"], "PCA finds orthogonal linear axes of maximum variance (always standardize first); t-SNE/UMAP preserve local neighborhoods for visualization only.", "PCA(n_components=0.95).fit_transform(X_scaled)", "Retain 95% variance on digits data and inspect reconstruction.", ["Why can't you safely feed t-SNE coordinates as test features into a classifier?"], "Fit PCA strictly inside CV folds.", [q("ml-q16", "Principal Component Analysis (PCA)", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/data-analysis/principal-component-analysis-pca/", "Understand variance maximization and component loading.")]),
                topic("ml-17", "17. Feature Engineering", ["Scaling & power transforms", "Target/OHE encoding", "Aggregations & ratios"], "Domain-driven ratios, group aggregations, and temporal lags frequently beat swapping model families.", "ColumnTransformer([('num', StandardScaler(), num_cols), ('cat', OneHotEncoder(handle_unknown='ignore'), cat_cols)])", "Engineer 5 group-aggregation features inside a leakage-free Pipeline.", ["How do you encode unseen categories at inference time?"], "Always wrap transforms in Scikit-Learn Pipelines.", [q("ml-q17", "Kaggle Feature Engineering Course", "Medium", "Kaggle", "https://www.kaggle.com/learn/feature-engineering", "Build mutual-info, target encoding, and group features.")]),
                topic("ml-18", "18. Feature Selection", ["Filter (MI/corr)", "Permutation importance", "Embedded L1/tree"], "Permutation importance measures true validation metric drop when a column is shuffled, exposing redundant or noisy features.", "permutation_importance(model, X_val, y_val, n_repeats=10)", "Prune bottom features and verify CV stays flat or improves.", ["Why can tree split impurity importance mislead on high-cardinality features?"], "Prefer permutation importance or SHAP over raw Gini split counts.", [q("ml-q18", "Feature Selection Techniques", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/feature-selection-techniques-in-machine-learning/", "Compare filter, wrapper, and embedded selection.")]),
                topic("ml-19", "19. Model Evaluation", ["Precision, Recall, F1", "ROC-AUC vs PR-AUC", "Log-loss & Calibration"], "On rare positive classes (e.g., 0.1% fraud), ROC-AUC stays artificially high because TN is huge; use PR-AUC and calibration instead.", "average_precision_score(y_val, y_prob)", "Compare ROC-AUC vs PR-AUC on an imbalanced classifier.", ["Why does accuracy fail on imbalanced datasets?"], "Align offline evaluation metrics with real false-positive vs false-negative costs.", [q("ml-q19", "Precision and Recall in ML", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/precision-and-recall-in-machine-learning/", "Master confusion matrix trade-offs.")]),
                topic("ml-20", "20. Cross-validation", ["StratifiedKFold", "GroupKFold", "TimeSeriesSplit"], "Match CV split to data structure: Stratified for class balance, GroupKFold when users/patients repeat, TimeSeriesSplit for temporal data.", "tscv = TimeSeriesSplit(n_splits=5)", "Verify how random K-Fold leaks future data on a time series.", ["Why does random K-Fold leak when multiple rows belong to the same user?"], "Never allow the same entity or future timestamp in both train and validation.", [q("ml-q20", "Cross-Validation & Data Leakage", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/data-leakage-in-machine-learning/", "Prevent preprocessing and split leakage.")]),
                topic("ml-21", "21. Hyperparameter Tuning", ["Grid vs Random", "Optuna Bayesian TPE", "Early stopping"], "Random search and Bayesian optimization (Optuna) outperform Grid search because most parameters have uneven sensitivity.", "study = optuna.create_study(direction='maximize')", "Run a 25-trial Optuna sweep for LightGBM.", ["Why does Random Search beat Grid Search in high dimensions?"], "Optimize on CV score, never on a single lucky split.", [q("ml-q21", "Hyperparameter Tuning Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/hyperparameter-tuning/", "Compare Grid, Random, and Bayesian tuning.")]),
                topic("ml-22", "22. Bias-Variance Trade-off", ["Error decomposition", "Learning curves", "High bias vs variance fixes"], "High bias underfits both train and val (add features/capacity); high variance shows a wide train-val gap (add data/regularization/reduce depth).", "Error = Bias^2 + Variance + Irreducible Noise", "Diagnose a model using learning curves.", ["How does increasing tree depth affect bias and variance?"], "Always check training score alongside validation score.", [q("ml-q22", "Bias-Variance Tradeoff", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/bias-vs-variance-in-machine-learning/", "Interpret underfitting vs overfitting curves.")]),
                topic("ml-23", "23. Regularization", ["L1 Lasso sparsity", "L2 Ridge shrinkage", "ElasticNet"], "L1's diamond constraint corners drive irrelevant weights to exact zero; L2 shrinks correlated weights smoothly.", "Ridge(alpha=1.0) vs Lasso(alpha=0.05)", "Compare coefficient magnitudes across L1 and L2 models.", ["Geometrically, why does L1 produce sparse weights while L2 does not?"], "Scale features before applying L1/L2 penalties.", [q("ml-q23", "Regularization in Machine Learning", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/regularization-in-machine-learning/", "Contrast Ridge, Lasso, and ElasticNet.")]),
                topic("ml-25", "25. Explainable AI", ["Global vs local explanations", "PDP & ICE plots", "Model transparency"], "Explainability verifies models learn domain-valid signals rather than spurious leakage proxies.", "PartialDependenceDisplay.from_estimator(model, X, ['age'])", "Generate PDP and ICE plots for top 2 features.", ["Difference between PDP (average effect) and ICE (per-instance trajectories)?"], "Never confuse correlation in explanations with causal intervention.", [q("ml-q25", "Explainable AI Overview", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/artificial-intelligence/what-is-explainable-ai-xai/", "Review intrinsic vs post-hoc interpretability.")]),
                topic("ml-26", "26. SHAP", ["Shapley game-theory axioms", "TreeSHAP", "Waterfall & summary plots"], "SHAP fairly attributes each feature's marginal contribution across coalitions; TreeSHAP runs exact attribution in polynomial time for tree ensembles.", "explainer = shap.TreeExplainer(xgb_model); vals = explainer(X_val)", "Inspect top global beeswarm and 1 local false-positive waterfall.", ["Why is SHAP additive (`base_value + sum(shap_values) = prediction`)?"], "Check background dataset choice when explaining correlated features.", [q("ml-q26", "SHAP Values Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/shap-values-and-interpretability-in-machine-learning/", "Interpret global and local Shapley attributions.")]),
                topic("ml-27", "27. Anomaly Detection", ["Isolation Forest", "LOF & One-Class SVM", "Alert precision"], "Isolation Forest isolates anomalies in fewer random splits than normal points, scaling well without needing labeled fraud examples.", "IsolationForest(contamination=0.01).fit(X_train)", "Score synthetic outliers and measure precision@top-K alerts.", ["Why do anomalies require fewer tree splits in Isolation Forest?"], "Pair unsupervised anomaly scores with business thresholding.", [q("ml-q27", "Anomaly Detection Algorithms", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/machine-learning-for-anomaly-detection/", "Compare Isolation Forest, LOF, and statistical thresholds.")]),
                topic("ml-28", "28. Imbalanced Learning", ["Class weights", "Threshold optimization", "SMOTE leakage warning"], "Prefer `class_weight` / `scale_pos_weight` and cost-based threshold tuning before synthetic oversampling; if using SMOTE, apply ONLY inside training folds.", "f1_best_thresh = argmax_t F1(y_val, y_prob >= t)", "Tune decision threshold using precision-recall curve.", ["Why does applying SMOTE before train-test split invalidate validation?"], "Always check probability calibration when reweighting classes.", [q("ml-q28", "Handling Imbalanced Data", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/handling-imbalanced-data-for-classification/", "Practice class weights, thresholding, and resampling safely.")]),
                topic("ml-29", "29. Time Series", ["Stationarity & seasonality", "Lag & rolling features", "Expanding-window CV"], "Lag features and rolling means let LightGBM capture complex non-linear patterns across thousands of series cleanly when paired with expanding-window CV.", "df['lag_7'] = df.groupby('sku')['sales'].shift(7)", "Build a 7-day lag + rolling-mean forecast and evaluate WAPE.", ["Why does MAPE explode or fail on zero-demand SKUs?"], "Never leak future targets in rolling windows (`shift(1)` before `.rolling()`).", [q("ml-q29", "Time Series Forecasting Basics", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/time-series-forecasting/", "Review stationarity, decomposition, and lag features.")]),
                topic("ml-30", "30. Model Deployment", ["Pipeline serialization", "Schema validation", "Monitoring"], "Serialize the entire preprocessing + model Pipeline together so production inputs transform identically to training.", "joblib.dump(pipeline, 'model_v1.joblib')", "Wrap a trained Scikit-Learn Pipeline behind a typed FastAPI endpoint.", ["How do you prevent feature skew between training notebooks and serving code?"], "Version model artifact + feature schema + evaluation metrics together.", [q("ml-q30", "Deploying ML Models", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/deploy-machine-learning-model-using-flask/", "Understand serialization and REST inference serving.")]),
            ]),
        ],
    },
    {
        "id": "dl",
        "nav_label": "Deep Learning",
        "title": "Deep Learning",
        "description": "Neural network mechanics, PyTorch mastery, normalization/regularization, CNNs, and sequence models.",
        "chapters": [
            chapter("dl-ch1", "Chapter 1: Neural Networks & PyTorch", [
                topic("dl-nn", "Perceptrons, Activations & Backpropagation", ["ReLU, GELU, Softmax", "Vanishing gradients", "Xavier/He init"], "Smooth non-linearities (GELU/ReLU) and proper weight variance initialization keep gradients flowing across deep layers.", "nn.Linear(d_in, d_h) -> nn.GELU() -> nn.Linear(d_h, d_out)", "Trace forward and backward pass of a 2-layer MLP by hand.", ["Why does sigmoid saturate and vanish gradients in deep networks?"], "Use He init with ReLU, Xavier with tanh, and clip exploding norms.", [q("dl-q1", "Artificial Neural Networks Guide", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/deep-learning/artificial-neural-networks-and-its-applications/", "Review activations, loss, and backprop.")]),
                topic("dl-pytorch", "PyTorch Tensors, Autograd & Training Loops", ["Dataset & DataLoader", "zero_grad / backward / step", "train() vs eval()"], "Always zero gradients each batch, call `model.train()` during training and `model.eval()` + `torch.no_grad()` during validation.", "optimizer.zero_grad(); loss.backward(); optimizer.step()", "Train a 2-layer PyTorch MLP with validation tracking.", ["What breaks if you forget model.eval() during inference? (Dropout & BatchNorm stats)"], "Verify input/label shapes and device placement before training.", [q("dl-q2", "Training Neural Networks with PyTorch", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/deep-learning/training-neural-networks-with-validation-using-pytorch/", "Implement a clean train + validation loop.")]),
                topic("dl-reg", "Normalization, Regularization & Optimizers", ["BatchNorm vs LayerNorm", "Dropout & Weight Decay", "AdamW + Cosine LR"], "BatchNorm normalizes across the batch (great for CNNs); LayerNorm/RMSNorm normalizes across features per token (standard in Transformers).", "nn.LayerNorm(d_model)", "Compare convergence of SGD vs AdamW on an MLP.", ["Why do Transformers use LayerNorm instead of BatchNorm?"], "Pair AdamW with warmup + cosine learning rate decay.", [q("dl-q3", "PyTorch Optimizers Reference", "Medium", "PyTorch Docs", "https://pytorch.org/docs/stable/optim.html", "Review AdamW and LR scheduler APIs.")]),
            ]),
            chapter("dl-ch2", "Chapter 2: Vision CNNs & Sequence Models", [
                topic("dl-cnn", "Convolutional Neural Networks & ResNets", ["Conv2d, stride, padding", "Receptive field", "Residual skip connections"], "Residual skip connections `y = F(x) + x` create direct gradient highways, allowing very deep vision backbones to train cleanly.", "out = self.block(x) + x", "Fine-tune a pretrained ResNet on a small image dataset.", ["Why do residual skip connections solve degradation in deep networks?"], "Use pretrained backbones + task heads before training CNNs from scratch.", [q("dl-q4", "CNN Architecture Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/deep-learning/convolutional-neural-network-cnn-in-machine-learning/", "Understand conv kernels, pooling, and ResNets.")]),
                topic("dl-seq", "RNNs, LSTMs, Embeddings & Attention Prep", ["Hidden state recurrence", "LSTM gates", "Dense embeddings"], "LSTMs mitigate short-term vanishing gradients via cell-state gates, yet sequential dependence still limits parallelism — motivating self-attention.", "nn.Embedding(vocab_size, d_model)", "Train a text classifier using learned embeddings + pooling or LSTM.", ["Why did Transformers replace RNNs/LSTMs for long-context NLP?"], "Dense embeddings map discrete tokens into continuous semantic geometry.", [q("dl-q5", "Introduction to LSTM Networks", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/deep-learning/deep-learning-introduction-to-long-short-term-memory/", "Review forget, input, and output gates.")]),
            ]),
        ],
    },
    {
        "id": "genai",
        "nav_label": "Generative AI",
        "title": "Generative AI Foundations",
        "description": "Transformer architecture, self-attention math, tokenization, alignment (SFT/RLHF/DPO), and multimodal concepts.",
        "chapters": [
            chapter("gai-ch1", "Chapter 1: Transformers & Attention", [
                topic("ai-trans", "Transformer Architecture & Self-Attention Math", ["Q/K/V projections", "Scaled dot-product", "Multi-head & causal mask", "RoPE & KV-Cache"], "Attention weights pairwise token affinities via softmax((Q K^T)/sqrt(d_k)). Scaling by sqrt(d_k) keeps softmax gradients healthy; KV-cache avoids recomputing past keys/values during generation.", "scores = (Q @ K.transpose(-2, -1)) / math.sqrt(d_k)", "Implement Scaled Dot-Product Attention and causal masking in PyTorch.", ["Why divide QK^T by sqrt(d_k)?", "How does KV-cache reduce decoding time per token?"], "Master tensor shapes (B, H, T, d_head) and causal masking.", [q("gai-q1", "Transformer Neural Network Guide", "Hard", "GeeksforGeeks", "https://www.geeksforgeeks.org/deep-learning/transformer-neural-network-in-deep-learning/", "Study encoder-decoder vs decoder-only attention.")]),
            ]),
            chapter("gai-ch2", "Chapter 2: Pretraining, Tokenization & Alignment", [
                topic("ai-tok", "Tokenization, Sampling & Alignment (SFT, RLHF, DPO)", ["BPE / WordPiece", "Temperature, top-k, top-p", "SFT vs RLHF vs DPO"], "Next-token pretraining learns world knowledge; SFT teaches instruction-following; DPO/RLHF aligns helpfulness and safety preferences.", "probs = softmax(logits / temp)", "Implement top-p (nucleus) sampling in NumPy/Python.", ["Why do LLMs struggle with character-counting tasks? (Subword BPE tokenization)"], "Lower temperature for factual extraction; tune top-p for diverse generation.", [q("gai-q2", "Hugging Face LLM Course", "Medium", "Hugging Face", "https://huggingface.co/learn/nlp-course", "Hands-on transformers, tokenizers, and fine-tuning.")]),
            ]),
        ],
    },
    {
        "id": "llm_eng",
        "nav_label": "LLM Engineering",
        "title": "LLM Engineering",
        "description": "Building production RAG systems, LoRA/QLoRA fine-tuning, tool-calling AI agents, and rigorous LLM evaluations.",
        "chapters": [
            chapter("llm-ch1", "Chapter 1: Retrieval & Fine-Tuning", [
                topic("ai-rag", "Embeddings, Hybrid Search & Production RAG", ["Chunking & metadata", "BM25 + dense RRF", "Cross-encoder reranking", "HNSW / IVF-PQ"], "Production RAG pairs semantic vector search with lexical BM25 (hybrid RRF) and a cross-encoder reranker before feeding grounded context to the LLM.", "score = 1/(k + rank_bm25) + 1/(k + rank_vec)", "Build a mini NumPy + BM25 hybrid retriever over 20 markdown snippets.", ["How do you debug whether a bad RAG answer is a retrieval vs generation failure?"], "Measure Context Recall first; bad retrieval cannot be prompted away.", [q("llm-q1", "Retrieval-Augmented Generation (RAG) Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/nlp/what-is-retrieval-augmented-generation-rag/", "Design chunking, vector search, and grounding.")]),
                topic("ai-ft", "Fine-Tuning, LoRA, QLoRA & Quantization", ["RAG vs Fine-tuning", "Low-rank delta W + BA", "FP16, INT8, NF4"], "LoRA freezes base weights W and trains tiny low-rank adapter matrices B*A, cutting VRAM dramatically; QLoRA combines 4-bit quantized base weights with LoRA.", "W_eff = W_frozen + (alpha / r) * (B @ A)", "Calculate trainable parameter savings of rank-8 LoRA on attention projections.", ["When should you choose RAG over LoRA fine-tuning?"], "Use RAG for changing facts/citations; LoRA for style, format, or domain skill.", [q("llm-q2", "Low-Rank Adaptation (LoRA) Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/deep-learning/low-rank-adaptation-lora-in-deep-learning/", "Understand rank r, scaling alpha, and VRAM savings.")]),
            ]),
            chapter("llm-ch2", "Chapter 2: Agents, Guardrails & Evals", [
                topic("ai-agents", "AI Agents, Tool Calling & Guardrails", ["Typed tool schemas", "Bounded step loops", "Prompt injection defense"], "Reliable agents enforce strict JSON tool schemas, step/token budgets, read-only sandboxing, and explicit abstention when tools fail.", "while steps < MAX_STEPS: ...", "Build a schema-validated tool router with retry limits in Python.", ["When is a deterministic workflow better than an autonomous agent loop?"], "Keep human confirmation or strict guardrails on state-mutating actions.", [q("llm-q3", "AI Agents Architecture Guide", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/artificial-intelligence/ai-agents/", "Review planning, tool use, and memory.")]),
                topic("ai-evals", "LLM & RAG Evaluation Frameworks", ["Faithfulness & Context Recall", "Golden datasets", "LLM-as-a-judge biases"], "Evaluate both retrieval (Recall@K, MRR) and generation (Faithfulness, Answer Relevance, schema validity) on a curated golden dataset.", "eval_pass_rate = mean(faithfulness >= 0.8 and valid_json)", "Create a 15-example golden eval set with automated assertions.", ["What biases affect LLM-as-a-judge (position bias, verbosity bias)?"], "Combine deterministic code checks, retrieval metrics, and calibrated judges.", [q("llm-q4", "Hugging Face Hub & Evaluation Docs", "Medium", "Hugging Face", "https://huggingface.co/", "Explore open models, benchmarks, and eval datasets.")]),
            ]),
        ],
    },
    {
        "id": "prod_ml",
        "nav_label": "Production ML",
        "title": "Production ML",
        "description": "Turning notebooks into fast, reliable, containerized prediction services with clean APIs and tests.",
        "chapters": [
            chapter("pml-ch1", "Chapter 1: Serving & Containerization", [
                topic("ops-api", "FastAPI Model Serving & Async Inference", ["Pydantic input/output schemas", "Lifespan model preload", "Timeouts & batching"], "Load models once during FastAPI lifespan startup—never inside per-request handlers—and validate inputs strictly with Pydantic.", "@app.post('/predict', response_model=PredOut)", "Wrap a model in FastAPI with /health and /predict endpoints.", ["How do dynamic micro-batching and async I/O improve inference throughput?"], "Enforce timeouts, schema bounds, and graceful error responses.", [q("pml-q1", "FastAPI Introduction & Patterns", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/python/fastapi-introduction/", "Build typed REST endpoints with Pydantic.")]),
                topic("ops-docker", "Docker & Reproducible Environments", ["Multi-stage builds", "Pinned lockfiles", "Non-root slim images"], "Containers ensure identical Python, CUDA/CPU library, and OS behavior from laptop to cloud.", "FROM python:3.12-slim", "Write a Dockerfile for your FastAPI model server and verify /health.", ["Why use multi-stage Docker builds for Python ML images?"], "Pin dependency versions and keep weights separate or cached cleanly.", [q("pml-q2", "Docker Get Started Guide", "Easy", "Docker Docs", "https://docs.docker.com/get-started/", "Containerize and run an API cleanly.")]),
            ]),
        ],
    },
    {
        "id": "mlops",
        "nav_label": "MLOps",
        "title": "MLOps",
        "description": "Experiment tracking, model registries, CI/CD gates, feature parity, and production drift monitoring.",
        "chapters": [
            chapter("ops-ch1", "Chapter 1: Tracking, CI/CD & Monitoring", [
                topic("ops-track", "Experiment Tracking & Model Registry", ["MLflow / W&B logging", "Data & code lineage", "Stage promotion"], "Log dataset hash, hyperparameters, CV metrics, and serialized pipeline artifacts for every run so any model version is reproducible.", "mlflow.log_params(cfg); mlflow.log_metric('pr_auc', score)", "Instrument a training script with structured run logging.", ["What metadata is required to reproduce a model 6 months later?"], "Never promote a model without reproducible data + code + metric lineage.", [q("ops-q1", "MLflow Tracking Documentation", "Medium", "MLflow Docs", "https://mlflow.org/docs/latest/index.html", "Log runs, parameters, and registered models.")]),
                topic("ops-cicd", "CI/CD for ML, Testing & Rollouts", ["Data/model behavioral tests", "Shadow & canary rollouts", "Rollback triggers"], "Test ML systems at 3 levels: unit tests (transforms), data schema tests (nulls/ranges), and model quality/invariance gates.", "assert model.predict(perturbed) <= threshold", "Add a GitHub Actions workflow running schema and regression checks.", ["Difference between shadow deployment and canary deployment?"], "Always keep an automated fallback/rollback path.", [q("ops-q2", "GitHub Actions CI/CD Docs", "Easy", "GitHub Docs", "https://docs.github.com/en/actions", "Automate test and model verification workflows.")]),
                topic("ops-mon", "Drift Monitoring & Feature Stores", ["Data drift (PSI/KS)", "Concept drift", "Training-serving skew"], "Monitor P(X) feature drift, prediction distribution shifts, p95 latency, and delayed ground-truth KPIs; share transform code via a Feature Store.", "PSI = sum((actual_pct - exp_pct) * ln(actual_pct / exp_pct))", "Compute Population Stability Index (PSI) between train and shifted test features.", ["Distinguish data drift from concept drift and give an example of each."], "Pair statistical drift alerts with actual business metric checks.", [q("ops-q3", "ML Monitoring & Drift Guide", "Medium", "Evidently AI", "https://www.evidentlyai.com/ml-in-production", "Learn PSI, KS test, and production observability.")]),
            ]),
        ],
    },
    {
        "id": "data_eng",
        "nav_label": "Data Engineering",
        "title": "Data Engineering",
        "description": "Dimensional modeling, ETL/ELT idempotency, distributed PySpark concepts, and workflow orchestration.",
        "chapters": [
            chapter("de-ch1", "Chapter 1: Modeling & Pipelines", [
                topic("de-model", "Warehousing, Star Schema & Lakehouse", ["OLTP vs OLAP", "Fact & dimension tables", "Parquet & partitioning"], "Columnar formats (Parquet) and Star Schemas optimize analytical scans by reading only needed columns and partitions.", "FactOrders(order_id, user_key, date_key, amount)", "Design a Star Schema for an e-commerce analytics warehouse.", ["Why is denormalized Star Schema preferred over 3NF in analytics warehouses?"], "Partition large tables by date/event_dt and watch small-file explosion.", [q("de-q1", "W3Schools SQL Database Design", "Easy", "W3Schools", "https://www.w3schools.com/sql/", "Review relational keys, constraints, and schemas.")]),
                topic("de-etl", "ETL/ELT, Idempotency & SCD Type 2", ["Incremental loads", "SCD Type 1 vs Type 2", "Data contracts"], "Every pipeline step should be idempotent so re-running a failed backfill for date D produces the exact same output without duplicates.", "MERGE INTO dim_user ... WHEN MATCHED ...", "Write an idempotent SQL MERGE or DELETE+INSERT backfill pattern.", ["How do you track historical dimension changes cleanly (SCD Type 2)?"], "Validate row counts, null rates, and primary-key uniqueness at boundaries.", [q("de-q2", "SQL Data Manipulation & Merges", "Medium", "SQLBolt", "https://sqlbolt.com/lesson/inserting_rows", "Practice safe inserts, updates, and deletes.")]),
            ]),
            chapter("de-ch2", "Chapter 2: Distributed Processing & Orchestration", [
                topic("de-spark", "PySpark Essentials & Data Skew", ["Lazy transformations vs actions", "Shuffle cost", "Broadcast joins & salting"], "Shuffles move data across executors and dominate Spark runtime; use broadcast joins for small dimension tables and key salting for skewed hot keys.", "df_large.join(broadcast(df_small), 'country_id')", "Explain how key salting fixes a 99%-complete stalled Spark stage.", ["What triggers a wide shuffle in Spark vs a narrow transformation?"], "Filter early, project only needed columns, and inspect Spark UI skew.", [q("de-q3", "Distributed Join & Skew Patterns", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/big-data/apache-spark-architecture/", "Review DAGs, partitions, and shuffles.")]),
                topic("de-stream", "Orchestration & Streaming Basics", ["Airflow DAGs & retries", "Kafka topics & partitions", "At-least-once vs exactly-once"], "Streaming systems decouple producers and consumers via partitioned logs; pair at-least-once delivery with idempotent consumers.", "event_time vs processing_time watermarks", "Sketch an event-time windowed aggregation handling late-arriving mobile events.", ["How do watermarks handle late-arriving streaming data?"], "Design for idempotency and dead-letter queues.", [q("de-q4", "Data Pipelines & Streaming Overview", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/data-engineering/what-is-data-engineering/", "Review batch vs streaming architectures.")]),
            ]),
        ],
    },
    {
        "id": "ml_sys",
        "nav_label": "ML System Design",
        "title": "ML System Design",
        "description": "End-to-end architecture blueprints for large-scale recommendation, fraud detection, semantic search, and forecasting.",
        "chapters": [
            chapter("sys-ch1", "Chapter 1: Core Blueprint & Case Studies", [
                topic("sys-frame", "6-Step ML System Design Framework", ["Business -> ML framing", "Features & label delay", "Offline/online metrics", "Serving & drift"], "Structure every design interview: 1) Clarify scale/SLA, 2) Frame objective & labels, 3) Features & data flow, 4) Model & training, 5) Serving architecture, 6) Evaluation & monitoring.", "SLA < 100ms p95 -> Two-stage Retrieval + Ranking", "Practice outlining a full ML design in 5 minutes using the 6-step template.", ["Why always separate offline training metrics from online A/B guardrails?"], "Lead with constraints, latency budgets, and label quality.", [q("sys-q1", "ML System Design Framework", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/ml-system-design/", "Study end-to-end ML architecture structure.")]),
                topic("sys-recsys", "Recommender Systems (Two-Stage Architecture)", ["Two-tower retrieval", "GBDT/DLRM ranking", "Cold start & diversity"], "Retrieve top-500 candidates fast via ANN + heuristics, rank with rich cross-features, and re-rank for freshness, diversity (MMR), and business rules.", "Recall@500 (Stage 1) -> NDCG@10 (Stage 2)", "Diagram a two-tower embedding + LightGBM ranker pipeline.", ["How do you handle brand-new users and items (cold start)?"], "Watch position bias and feedback loops.", [q("sys-q2", "Recommendation System Design", "Hard", "GeeksforGeeks", "https://www.geeksforgeeks.org/machine-learning/recommendation-system-in-python/", "Contrast collaborative filtering, content-based, and two-stage ranking.")]),
                topic("sys-fraud", "Real-Time Fraud Detection Architecture", ["Streaming velocity features", "Delayed chargeback labels", "Precision/Recall SLA"], "Real-time fraud needs <50ms scoring combining graph/velocity SQL/Redis features with calibrated GBDTs and human-review queues for borderline scores.", "score > 0.90 -> Block | 0.65..0.90 -> Step-up Auth", "Design online feature computation for 1-hour transaction velocity.", ["How do delayed fraud labels impact online retraining?"], "Use PR-AUC, false-positive customer friction cost, and shadow testing.", [q("sys-q3", "Fraud Detection ML Architecture", "Hard", "Kaggle", "https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud", "Explore real-world extreme imbalance fraud features.")]),
                topic("sys-search", "Semantic Search & Enterprise RAG at Scale", ["Query understanding", "Hybrid BM25 + ANN", "Cross-encoder reranking"], "Scale enterprise search with ACL permission filtering before/inside retrieval, hybrid lexical+dense fusion, and latency-budgeted reranking.", "Filter ACLs -> Top-50 Hybrid -> Rerank Top-5", "Design multi-tenant document ACL enforcement in vector search.", ["Why must document access permissions be enforced during retrieval, not post-generation?"], "Prevent cross-tenant leakage and measure Recall@K.", [q("sys-q4", "Semantic Search & RAG Architecture", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/nlp/what-is-retrieval-augmented-generation-rag/", "Review retrieval scaling and reranking.")]),
            ]),
        ],
    },
    {
        "id": "research",
        "nav_label": "Research",
        "title": "Research & Applied Science",
        "description": "Critical paper reading, rigorous ablations, causal inference foundations, and clear scientific writing.",
        "chapters": [
            chapter("res-ch1", "Chapter 1: Scientific Method & Causal Inference", [
                topic("res-read", "3-Pass Paper Reading & Reproduction", ["Skimming claims", "Checking baselines", "Implementing equations"], "Pass 1: title/abstract/figures (10 min). Pass 2: method & ablations (45 min). Pass 3: re-derive equations and test failure cases.", "Check: were baselines tuned fairly with equal compute?", "Read 1 recent paper on Hugging Face Papers and write a 5-bullet critique.", ["What makes an ablation table convincing vs misleading?"], "Verify claims against compute budgets and baseline strength.", [q("res-q1", "Hugging Face Daily Papers", "Medium", "Hugging Face", "https://huggingface.co/papers", "Browse and critically summarize an applied AI paper.")]),
                topic("res-causal", "Experimental Rigor & Causal Inference", ["Confounders & DAGs", "Difference-in-Differences", "Propensity scores"], "Correlation != causation. When randomization fails, DiD compares treated vs control trends assuming parallel pre-trends; propensity matching balances observed covariates.", "DiD = (Y_treat,post - Y_treat,pre) - (Y_ctrl,post - Y_ctrl,pre)", "Sketch a causal DAG with a confounder and a collider.", ["Why should you NOT condition on a collider variable?"], "State identifying assumptions explicitly (parallel trends, unconfoundedness).", [q("res-q2", "Causal Inference Introduction", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/data-science/causal-inference-in-data-science/", "Review confounders, DAGs, and DiD.")]),
            ]),
        ],
    },
    {
        "id": "product",
        "nav_label": "Product Analytics",
        "title": "Product & Business Analytics",
        "description": "Product sense, metric trees, funnel diagnostics, root-cause analysis (RCA), and experiment trade-offs.",
        "chapters": [
            chapter("pa-ch1", "Chapter 1: Metrics, Funnels & RCA", [
                topic("pa-metrics", "North Star, Guardrail & Funnel Metrics", ["AARRR funnel", "DAU/WAU/MAU stickiness", "Metric decomposition"], "Pair every primary growth metric with guardrail metrics (latency, crash rate, churn, quality) so teams don't optimize clicks at the expense of retention.", "Revenue = Traffic * Conversion * AOV", "Build a metric tree for an AI learning platform.", ["Why pair conversion lift with a long-term retention guardrail?"], "Measure value delivered, not just surface clicks.", [q("pa-q1", "Product Metrics & Analytics Guide", "Easy", "GeeksforGeeks", "https://www.geeksforgeeks.org/data-science/metrics-for-product-analytics/", "Review North Star, funnel, and cohort KPIs.")]),
                topic("pa-rca", "Root-Cause Analysis (RCA) & Trade-off Cases", ["Telemetry check first", "Segmentation slicing", "Seasonality vs regression"], "When a KPI drops suddenly: 1) Check logging/ETL bugs, 2) Check external seasonality/outages, 3) Slice by OS/app-version/geo/user-cohort, 4) Trace funnel bottleneck.", "Drop isolated to iOS v4.2 checkout step -> hotfix", "Walk through a structured 15% DAU drop RCA case.", ["Why rule out data pipeline / logging regressions before proposing product fixes?"], "Follow a top-down MECE checklist rather than guessing.", [q("pa-q2", "A/B & Product Experiment Case Practice", "Medium", "GeeksforGeeks", "https://www.geeksforgeeks.org/data-science/a-b-testing-in-data-science/", "Practice diagnosing experiment trade-offs and novelty effects.")]),
            ]),
        ],
    },
    {
        "id": "interview_prep",
        "nav_label": "Technical Interviews",
        "title": "Technical Interviews",
        "description": "Role-specific preparation across Data Scientist, ML/AI/GenAI Engineer, Applied Scientist, and Analyst rounds.",
        "chapters": [
            chapter("ip-ch1", "Chapter 1: Coding, ML Rounds & Behavioral Defence", [
                topic("ip-resume", "Resume Storytelling & Live Coding Strategy", ["Impact-quantified bullets", "Clarify -> Brute -> Optimal", "Dry-run edge cases"], "Think aloud clearly in coding rounds: confirm constraints, state brute force & complexity, implement cleanly, and test edge cases on paper.", "Situation -> Task -> Action -> Quantified Result", "Write crisp 2-minute spoken pitches for TalentBridge AI, LUNA, and AegisAML.", ["How do you handle getting stuck mid-way in a live coding round?"], "Clear communication and structured debugging win trust.", [q("ip-q1", "Interview Coding Practice Queue", "Medium", "LeetCode", "https://leetcode.com/problemset/", "Do a 45-min timed 1-Python + 1-SQL simulation.")]),
                topic("ip-behav", "Behavioral STAR & Project Defence", ["Ownership & conflict stories", "Architecture trade-offs", "Failure & learning"], "Every technical project story should explain WHY you chose that design over simpler alternatives and what metric/test proved it worked.", "STAR + 'What I would improve at 10x scale'", "Rehearse 5 STAR behavioral stories plus defence of AegisAML & TalentBridge AI.", ["Tell me about a time a model or system failed and how you diagnosed it."], "Be concrete, honest about trade-offs, and metric-driven.", [q("ip-q2", "AegisAML Live Reference Defence", "Medium", "Personal Project", "https://aegis-aml-fraud-engine.onrender.com", "Walk through Recursive CTEs and ACID concurrency triggers.")]),
            ]),
        ],
    },
    {
        "id": "projects",
        "nav_label": "Projects",
        "title": "Projects & Portfolio",
        "description": "Flagship builds (TalentBridge AI, LUNA, IIT Ropar InstiMart, AegisAML) plus 9 industry AI/Data portfolio builds.",
        "chapters": [
            chapter("pr-ch1", "Chapter 1: Flagship & Industry Portfolio Builds", [
                topic("pr-existing", "Flagship Projects: TalentBridge AI, LUNA, InstiMart & AegisAML", ["Architecture clarity", "Benchmarks & tests", "Live defence"], "Document problem, architecture, data/DB choices, quantitative checks, and next-step scaling limits for every flagship project.", "Problem -> Architecture -> Proof/Metrics -> Defence Qs", "Verify README, diagrams, and demo links for all 4 existing projects.", ["What is the strongest technical differentiator of AegisAML and TalentBridge AI?"], "Numbers and failure-case handling make projects unforgettable.", [q("pr-q1", "AegisAML Live Demo Review", "Medium", "Personal Project", "https://aegis-aml-fraud-engine.onrender.com", "Inspect API endpoints and prepare concurrency + SQL CTE defence.")]),
                topic("pr-builds", "Industry ML & GenAI Portfolio Builds", ["Churn, Fraud, Credit Risk", "RecSys & Forecasting", "RAG, AI SQL & Multi-Agent", "Production MLOps"], "Each portfolio build should prove an end-to-end engineering skill: leakage-free CV, calibration, hybrid RAG evals, AST SQL guardrails, or Docker CI.", "Repo + Tests + Eval Metrics + Architecture Diagram", "Pick your next build from the Projects view and complete its dev + test checklists.", ["How do you prove a portfolio project isn't just a toy notebook?"], "Include unit tests, evaluation benchmarks, and clean reproducible setup.", [q("pr-q2", "Kaggle Competitions & Project Datasets", "Medium", "Kaggle", "https://www.kaggle.com/competitions", "Select datasets and benchmark against clean baselines.")]),
            ]),
        ],
    },
]

PROJECTS = [
    {
        "id": "proj-talentbridge",
        "name": "TalentBridge AI",
        "category": "Existing Flagship",
        "status": "COMPLETED",
        "objective": "Transparent multi-agent AI recruitment and talent governance platform with independent bias auditing and human-in-the-loop decisions.",
        "outcomes": ["Multi-agent orchestration", "PDF resume parsing", "Bias audit & EU AI Act compliance logging"],
        "technologies": ["JavaScript", "Python", "PDF.js", "Multi-Agent LLM", "HTML/CSS"],
        "github_url": "https://github.com/ratna1502",
        "docs_url": "",
        "dataset_url": "",
        "architecture_url": "",
        "deployment_url": "",
        "dev_checklist": ["Job description analyzer & rubric builder", "Candidate PDF resume ingestion", "Independent bias audit panel", "Human decision override audit log"],
        "test_checklist": ["Verify bias proxy detection edge cases", "Validate rubric score determinism", "Test PDF extraction error handling"],
        "defence_questions": [
            "How does the Independent Bias Auditor prevent proxy discrimination?",
            "Why keep a mandatory human-in-the-loop override with rationale?",
            "How would you evaluate screening precision and recall quantitatively?"
        ],
    },
    {
        "id": "proj-luna",
        "name": "LUNA",
        "category": "Existing Flagship",
        "status": "COMPLETED",
        "objective": "Real-time IST-aware personal AI habit tracker and deterministic daily scheduler integrated with Google Calendar & Sheets.",
        "outcomes": ["Deterministic past-clipping scheduler", "Calendar/timetable collision deduplication", "Habit consistency analytics"],
        "technologies": ["Python", "Streamlit", "Google Apps Script", "Google Calendar API", "SQLite"],
        "github_url": "https://github.com/ratna1502",
        "docs_url": "",
        "dataset_url": "",
        "architecture_url": "",
        "deployment_url": "",
        "dev_checklist": ["Read-only timetable protection", "Google Calendar sync & collision dedup", "Priority-weighted study block packing", "Habit_Logs persistence"],
        "test_checklist": ["Test past-clipping around midnight IST", "Verify calendar overlap edge cases", "Verify SQLite/Sheets fallback"],
        "defence_questions": [
            "How does your scheduling algorithm handle priority weights vs fixed routine anchors?",
            "How do you ensure idempotent synchronization with Google Calendar?"
        ],
    },
    {
        "id": "proj-instimart",
        "name": "IIT Ropar InstiMart",
        "category": "Existing Flagship",
        "status": "PRACTISING",
        "objective": "Campus commerce & marketplace platform engineered with relational integrity, search, and clean transaction workflows.",
        "outcomes": ["Relational schema design", "Search & listing workflows", "Role-based access & order integrity"],
        "technologies": ["Python", "SQL", "FastAPI/Flask", "HTML/CSS", "JavaScript"],
        "github_url": "https://github.com/ratna1502",
        "docs_url": "",
        "dataset_url": "",
        "architecture_url": "",
        "deployment_url": "",
        "dev_checklist": ["Normalized relational schema", "Product catalog & search filters", "Order lifecycle & concurrency checks"],
        "test_checklist": ["Verify inventory locking on concurrent orders", "Test input validation & auth guards"],
        "defence_questions": [
            "How did you prevent race conditions during concurrent checkout?",
            "Which SQL indexes improved catalog search latency the most?"
        ],
    },
    {
        "id": "proj-aegisaml",
        "name": "AegisAML",
        "category": "Existing Flagship",
        "status": "COMPLETED",
        "objective": "Real-time transaction monitoring & anti-money laundering engine using Recursive SQL CTEs, ACID triggers, and automated SAR dossiers.",
        "outcomes": ["WITH RECURSIVE circular mule-ring detection", "ACID trigger double-spend prevention", "FinCEN SAR legal dossier automation"],
        "technologies": ["Python", "FastAPI", "SQLite", "PostgreSQL", "Recursive SQL CTEs"],
        "github_url": "https://github.com/ratna1502",
        "docs_url": "",
        "dataset_url": "",
        "architecture_url": "",
        "deployment_url": "https://aegis-aml-fraud-engine.onrender.com",
        "dev_checklist": ["Recursive SQL cycle detection", "Double-entry balance & freeze triggers", "Structuring & velocity rules", "50-thread concurrency stress lab"],
        "test_checklist": ["Verify zero TOCTOU double-spend under 50 concurrent threads", "Verify SQLite -> PostgreSQL schema parity"],
        "defence_questions": [
            "Why delegate graph cycle traversal to WITH RECURSIVE SQL instead of loading into Python?",
            "How do database triggers eliminate TOCTOU race conditions?"
        ],
    },
    {
        "id": "proj-churn",
        "name": "Customer Churn Prediction",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "End-to-end churn propensity model with cohort features, SHAP explainability, and retention ROI thresholding.",
        "outcomes": ["Leakage-free feature pipeline", "Imbalanced PR-AUC tuning", "SHAP retention drivers"],
        "technologies": ["Python", "Pandas", "Scikit-Learn", "XGBoost", "SHAP"],
        "github_url": "", "docs_url": "", "dataset_url": "https://www.kaggle.com/datasets/blastchar/telco-customer-churn", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["EDA & cohort churn rates", "Leakage-free CV pipeline", "Cost-benefit threshold optimization", "SHAP summary"],
        "test_checklist": ["Verify no target leakage across CV folds", "Unit-test preprocessing transformer"],
        "defence_questions": ["Why optimize expected retention lift instead of raw accuracy?"],
    },
    {
        "id": "proj-fraud",
        "name": "Fraud Detection",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Extreme-imbalance (<0.2% positives) real-time fraud scoring system using velocity aggregations and LightGBM.",
        "outcomes": ["Time-aware splitting", "PR-AUC & Recall@Fixed-FPR", "Probability calibration"],
        "technologies": ["Python", "LightGBM", "Scikit-Learn", "FastAPI", "SQL"],
        "github_url": "", "docs_url": "", "dataset_url": "https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["Chronological split", "Rolling velocity features", "Calibration & PR-AUC tuning", "FastAPI scoring endpoint"],
        "test_checklist": ["Confirm zero future leakage", "Latency benchmark < 30ms p95"],
        "defence_questions": ["Why is random K-Fold invalid for transaction fraud?"],
    },
    {
        "id": "proj-credit",
        "name": "Credit Risk Prediction",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Explainable Probability-of-Default scorecard combining WoE/IV binning, calibrated Logistic Regression, and CatBoost.",
        "outcomes": ["Calibration & Brier score", "Monotonic constraints", "Adverse-action SHAP reasons"],
        "technologies": ["Python", "CatBoost", "Statsmodels", "Scikit-Learn", "SHAP"],
        "github_url": "", "docs_url": "", "dataset_url": "https://www.kaggle.com/competitions/home-credit-default-risk", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["WoE / IV analysis", "Calibrated baseline + GBDT", "KS statistic & Gini evaluation"],
        "test_checklist": ["Check monotonic risk behavior", "Verify calibration reliability curve"],
        "defence_questions": ["Why is probability calibration critical in credit risk?"],
    },
    {
        "id": "proj-recsys",
        "name": "Recommendation Systems",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Two-stage recommender combining collaborative filtering / two-tower retrieval with LightGBM ranking evaluated by NDCG@10.",
        "outcomes": ["Candidate generation + ranking", "Cold-start fallback", "NDCG / Recall@K offline eval"],
        "technologies": ["Python", "PyTorch", "LightGBM", "NumPy", "Pandas"],
        "github_url": "", "docs_url": "", "dataset_url": "https://www.kaggle.com/datasets/grouplens/movielens-20m-dataset", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["Temporal split", "Two-Tower retriever", "Feature-rich ranker + NDCG@10"],
        "test_checklist": ["Verify zero user-history leakage", "Verify cold-start handling"],
        "defence_questions": ["Why separate candidate generation from ranking?"],
    },
    {
        "id": "proj-forecast",
        "name": "Demand Forecasting",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Multi-horizon retail demand forecasting using lag/rolling features, LightGBM, and rolling-origin CV.",
        "outcomes": ["TimeSeriesSplit backtesting", "Hierarchical reconciliation", "Quantile intervals"],
        "technologies": ["Python", "Pandas", "LightGBM", "Statsmodels"],
        "github_url": "", "docs_url": "", "dataset_url": "https://www.kaggle.com/competitions/store-sales-time-series-forecasting", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["Seasonal & holiday features", "Expanding-window backtest", "WAPE/SMAPE + quantiles"],
        "test_checklist": ["Verify strict lag causal alignment", "Check zero-sales SKUs"],
        "defence_questions": ["Why does MAPE break on zero-demand items?"],
    },
    {
        "id": "proj-rag",
        "name": "RAG Research Assistant",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Hybrid BM25 + dense vector RAG engine for research PDFs with cross-encoder reranking, inline citations, and evals.",
        "outcomes": ["Hybrid retrieval + reranking", "Grounded citations", "Golden-set Faithfulness & Recall eval"],
        "technologies": ["Python", "FastAPI", "Embeddings", "Vector Search", "PyMuPDF"],
        "github_url": "", "docs_url": "", "dataset_url": "https://huggingface.co/papers", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["PDF chunking with page metadata", "BM25 + dense RRF fusion", "Citation verifier & eval harness"],
        "test_checklist": ["Run golden eval benchmark", "Test unanswerable-question abstention"],
        "defence_questions": ["How did hybrid search + reranking improve Context Recall?"],
    },
    {
        "id": "proj-sql-ai",
        "name": "AI-Powered SQL Assistant",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Natural-language-to-SQL assistant with schema linking, read-only SQL AST guardrails, and execution accuracy benchmarks.",
        "outcomes": ["Schema linking", "Read-only AST sandbox", "Execution-based eval"],
        "technologies": ["Python", "SQLite/PostgreSQL", "LLM Structured Output", "FastAPI"],
        "github_url": "", "docs_url": "", "dataset_url": "https://yale-lily.github.io/spider", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["Schema introspection", "Read-only SQL validator", "Error-feedback retry loop"],
        "test_checklist": ["Block SQL injection & DROP/DELETE", "Benchmark execution accuracy"],
        "defence_questions": ["How do you guard against destructive queries or prompt injection?"],
    },
    {
        "id": "proj-agents",
        "name": "Multi-Agent AI Application",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Stateful planner-researcher-critic workflow with strict tool schemas, bounded retries, and trajectory evals.",
        "outcomes": ["Typed tool contracts", "Loop/budget guards", "Trace & trajectory eval"],
        "technologies": ["Python", "Pydantic", "Asyncio", "FastAPI"],
        "github_url": "", "docs_url": "", "dataset_url": "", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["Typed tool registry", "Max-step circuit breakers", "Structured trace logger"],
        "test_checklist": ["Test timeout recovery", "Verify deterministic schema outputs"],
        "defence_questions": ["When is a single workflow superior to a multi-agent loop?"],
    },
    {
        "id": "proj-mlops",
        "name": "Production ML Pipeline",
        "category": "Learning Build",
        "status": "NOT STARTED",
        "objective": "Containerized end-to-end ML pipeline with MLflow tracking, FastAPI serving, CI/CD, and PSI drift monitoring.",
        "outcomes": ["Reproducible Docker service", "Automated CI model gate", "Drift & latency monitoring"],
        "technologies": ["Python", "FastAPI", "Docker", "MLflow", "GitHub Actions", "Pytest"],
        "github_url": "", "docs_url": "", "dataset_url": "", "architecture_url": "", "deployment_url": "",
        "dev_checklist": ["Training + MLflow registration", "FastAPI + Pydantic + health", "Dockerfile + GitHub Actions CI"],
        "test_checklist": ["Automated schema + regression test in CI", "Container smoke test"],
        "defence_questions": ["How do you guarantee training-serving feature parity?"],
    },
]

INTERVIEW_ROLES = [
    "Data Scientist",
    "ML Engineer",
    "AI Engineer",
    "GenAI Engineer",
    "Applied Scientist",
    "Research Engineer",
    "Data Analyst",
    "Data Engineer",
    "Product Analyst",
]

INTERVIEW_ROUNDS = [
    {"id": "round-resume", "name": "Resume"},
    {"id": "round-python", "name": "Python"},
    {"id": "round-sql", "name": "SQL"},
    {"id": "round-dsa", "name": "DSA"},
    {"id": "round-stats", "name": "Probability and Statistics"},
    {"id": "round-ml", "name": "Machine Learning"},
    {"id": "round-dl", "name": "Deep Learning"},
    {"id": "round-genai", "name": "GenAI"},
    {"id": "round-mlops", "name": "MLOps"},
    {"id": "round-sys", "name": "System Design"},
    {"id": "round-case", "name": "Case Studies"},
    {"id": "round-proj", "name": "Project Defence"},
    {"id": "round-res", "name": "Research Discussion"},
    {"id": "round-behav", "name": "Behavioral Interview"},
]


def main() -> None:
    for subj in SUBJECTS:
        for ch in subj["chapters"]:
            for top in ch["topics"]:
                extras = EXTRA_TOPIC_QUESTIONS.get(top["id"], [])
                seen_ids = {item["id"] for item in top["questions"]}
                for item in extras:
                    if item["id"] not in seen_ids:
                        top["questions"].append(item)
                        seen_ids.add(item["id"])

    total_chapters = sum(len(s["chapters"]) for s in SUBJECTS)
    total_topics = sum(len(ch["topics"]) for s in SUBJECTS for ch in s["chapters"])
    total_questions = sum(len(t["questions"]) for s in SUBJECTS for ch in s["chapters"] for t in ch["topics"])

    payload = {
        "version": 2,
        "brand": "LUNA's Centre",
        "owner": "Ratna Singh",
        "subjects": SUBJECTS,
        "projects": PROJECTS,
        "interview_roles": INTERVIEW_ROLES,
        "interview_rounds": INTERVIEW_ROUNDS,
        "question_statuses": ["Not attempted", "Attempted", "Solved", "Needs revision"],
        "revision_intervals_days": [1, 3, 7, 14, 30],
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(
        f"Wrote {OUT_PATH}: {len(SUBJECTS)} subjects, {total_chapters} chapters, "
        f"{total_topics} topics, {total_questions} sequential topic questions, {len(PROJECTS)} projects"
    )


if __name__ == "__main__":
    main()
