# Python Foundation for Backend Developers (JS / C++ → Python → FastAPI & Django)

**Who this is for:** you already program (JavaScript, C++), you're new to Python, and your goal is to **read and write backend code** in FastAPI and Django confidently.

**How to use it:** read a part, run every snippet in a REPL or a scratch file, then do the exercises. Parts 0-9 are the language. Part 10 onward is where the language meets the frameworks.

**Assumed version:** a current Python 3.12 or newer. Everything here works on 3.10+ unless a note says otherwise.

| Part | Topic | Why it matters for backend |
|---|---|---|
| 0 | Mental model: Python vs JS vs C++ | Avoids 80% of beginner confusion |
| 1 | Setup, virtualenvs, project layout | Every backend project lives in one |
| 2 | Types, control flow | The basics, with Python's quirks |
| 3 | Lists, dicts, sets, comprehensions | 70% of daily Python |
| 4 | Functions, decorators, generators, context managers | `@app.get(...)`, `Depends`, `with` all come from here |
| 5 | Classes, dunder methods, dataclasses | Django models, Pydantic models |
| 6 | Modules, packages, imports | Reading any codebase |
| 7 | Exceptions | `HTTPException`, error handling |
| 8 | Type hints | **FastAPI and Pydantic are built on them** |
| 9 | async / await | FastAPI endpoints, concurrency |
| 10 | Backend essentials (config, logging, testing) | Real projects |
| 11 | Reading FastAPI code | Annotated walkthrough |
| 12 | Reading Django code | Annotated walkthrough |
| 13 | Pitfalls for JS / C++ developers | Bugs you will otherwise hit |
| 14 | Roadmap and practice projects | What to build, in what order |

---

# Part 0: The Mental Model

## Python in one paragraph

Python is **dynamically typed** (like JS) but **strongly typed** (unlike JS: `"1" + 1` is an error, not `"11"`). It is **interpreted** and garbage collected. Blocks are defined by **indentation**, not braces. **Everything is an object**, including functions, classes, and modules. Variables are **names that point to objects**, not boxes that hold values (this is the C++ → Python mindset shift).

## Side-by-side cheat sheet

| Concept | JavaScript | C++ | Python |
|---|---|---|---|
| Declare a variable | `const x = 5` | `int x = 5;` | `x = 5` (no keyword, no type) |
| Constant | `const` | `const` | Convention only: `MAX_RETRIES = 3` |
| Null | `null` / `undefined` | `nullptr` | `None` |
| Booleans | `true` / `false` | `true` / `false` | `True` / `False` (capitalized) |
| Logical ops | `&&` `\|\|` `!` | `&&` `\|\|` `!` | `and` `or` `not` |
| Value equality | `===` | `==` | `==` |
| Identity equality | n/a (reference `===` for objects) | pointer compare | `is` |
| Nullish default | `a ?? b` | n/a | `a if a is not None else b` |
| Ternary | `c ? a : b` | `c ? a : b` | `a if c else b` |
| String templates | `` `Hi ${name}` `` | `std::format` | `f"Hi {name}"` |
| Comments | `//` `/* */` | `//` `/* */` | `#` (docstrings use `"""..."""`) |
| Block | `{ }` | `{ }` | indentation + `:` |
| Else-if | `else if` | `else if` | `elif` |
| Loop over items | `for (const x of xs)` | `for (auto& x : xs)` | `for x in xs:` |
| Array / list | `[]` | `std::vector` | `list` |
| Object / map | `{}` | `std::unordered_map` | `dict` |
| Class instance method receiver | implicit `this` | implicit `this` | **explicit `self`** |
| Create instance | `new User()` | `User u;` / `new` | `User()` (no `new`) |
| Package manager | npm / pnpm | vcpkg / conan | pip / **uv** / poetry |
| Dependency file | `package.json` | `CMakeLists` | `pyproject.toml` / `requirements.txt` |
| Entry point | `index.js` | `main()` | any file, `if __name__ == "__main__":` |

## Variables are names, not boxes

```python
a = [1, 2, 3]
b = a            # b points at the SAME list (not a copy), same as JS objects
b.append(4)
print(a)         # [1, 2, 3, 4]

x = 10
y = x            # ints are immutable, so "changing" y rebinds the name
y += 1
print(x, y)      # 10 11
```

Rule of thumb: **assignment never copies**. Copy explicitly (`list(a)`, `a.copy()`, `copy.deepcopy(a)`).

## Mutable vs immutable

| Immutable (safe to share, can be dict keys) | Mutable (can change in place) |
|---|---|
| `int`, `float`, `bool`, `str`, `tuple`, `frozenset`, `None`, `bytes` | `list`, `dict`, `set`, most custom objects |

## Truthiness (this differs from JS)

Falsy values: `None`, `False`, `0`, `0.0`, `""`, `[]`, `{}`, `set()`, `()`. Everything else is truthy.

```python
if not items:          # idiomatic "is empty" check
    print("nothing here")

# JS gotcha: in JS, [] and {} are truthy. In Python they are FALSY.
```

## `==` vs `is`

```python
a = [1, 2]
b = [1, 2]
a == b        # True   (same value)
a is b        # False  (different objects)

if user is None:    # ALWAYS use `is` for None, True, False checks
    ...
```

## Numbers

```python
7 / 2      # 3.5     (always a float)
7 // 2     # 3       (floor division)
-7 // 2    # -4      (floors toward negative infinity, NOT toward zero like C++)
-7 % 3     # 2       (result takes the sign of the divisor, unlike C++)
2 ** 10    # 1024    (power)
10 ** 30   # fine: integers have arbitrary precision, no overflow
```

## No block scope

```python
for i in range(3):
    pass
print(i)        # 2  -> loop variable leaks out. Only functions, classes, modules create scope.

if True:
    message = "hello"
print(message)  # works
```

Name lookup order is **LEGB**: Local → Enclosing function → Global (module) → Built-in.

## Exercises (Part 0)

1. Predict the output, then run it: `print(bool([]), bool([0]), bool(""), bool(" "), 3 == 3.0, 3 is 3.0)`
2. Why does `-7 // 2` give `-4`? Compare with C++'s `-7 / 2`.
3. Create `a = {"x": [1]}` and `b = dict(a)`. Append to `b["x"]`. Does `a` change? Now fix it with `copy.deepcopy`.

---

# Part 1: Setup, Virtual Environments, Project Layout

## Install and run

```bash
python3 --version          # check you have 3.12+
python3                    # opens the REPL (like node's REPL). Exit with Ctrl+D
python3 script.py          # run a file
python3 -m http.server     # -m runs a module as a script
```

## Virtual environments (your `node_modules` equivalent)

Python installs packages **globally by default**, which becomes a mess. Always create one isolated environment per project.

**Classic way (built in):**

```bash
python3 -m venv .venv
source .venv/bin/activate         # macOS/Linux     (Windows: .venv\Scripts\activate)
pip install fastapi "uvicorn[standard]"
pip freeze > requirements.txt     # lock what is installed
deactivate
```

**Modern way (`uv`, a fast all-in-one tool, increasingly the default):**

```bash
uv init myapp && cd myapp          # creates pyproject.toml
uv add fastapi "uvicorn[standard]" # installs and records the dependency
uv add --dev pytest                # dev-only dependency
uv run python main.py              # runs inside the project's environment
uv run pytest
```

Either approach is fine. `pip` + `venv` is everywhere in tutorials and existing repos, so know both. Always add `.venv/` to `.gitignore`.

## Typical project layouts

**FastAPI service**

```
myapp/
├── pyproject.toml            # dependencies + tool config (like package.json)
├── .env                      # secrets (never commit)
├── app/
│   ├── __init__.py           # marks "app" as a package (can be empty)
│   ├── main.py               # creates the FastAPI() instance
│   ├── config.py             # settings
│   ├── db.py                 # engine / session
│   ├── models.py             # database tables
│   ├── schemas.py            # Pydantic request/response models
│   ├── deps.py               # dependencies (Depends)
│   └── routers/
│       ├── __init__.py
│       └── users.py          # APIRouter with user endpoints
└── tests/
    └── test_users.py
```

**Django project**

```
mysite/
├── manage.py                 # command-line entry point
├── mysite/                   # project package
│   ├── settings.py           # ALL configuration
│   ├── urls.py               # root URL routing
│   ├── asgi.py / wsgi.py     # server entry points
└── blog/                     # an "app" (a feature module)
    ├── models.py
    ├── views.py
    ├── urls.py
    ├── admin.py
    ├── migrations/
    └── tests.py
```

## The `__main__` guard

```python
# utils.py
def add(a, b):
    return a + b

if __name__ == "__main__":
    # runs only when you execute `python utils.py`
    # does NOT run when another file does `import utils`
    print(add(2, 3))
```

This exists because importing a module **executes it top to bottom**. You will see this guard constantly, and you'll see `uvicorn.run(...)` inside one.

---

# Part 2: Types and Control Flow

## Core types

```python
age = 30                 # int
price = 19.99            # float
name = "Ada"             # str (immutable, Unicode by default)
active = True            # bool
nothing = None           # NoneType
ready = 3 + 4j           # complex (you'll rarely need it)
```

## Strings

```python
name = "Ada"
f"Hello {name}"                    # f-string (use this everywhere)
f"{3.14159:.2f}"                   # '3.14'     format spec after the colon
f"{name!r}"                        # "'Ada'"    repr
f"{1_000_000:,}"                   # '1,000,000'
f"{x=}"                            # debug form: prints 'x=5' (3.8+)

"a,b,c".split(",")                 # ['a', 'b', 'c']
", ".join(["a", "b"])              # 'a, b'   <- the separator calls join (opposite of JS)
"  hi  ".strip()                   # 'hi'
"Hello".startswith("He")           # True
"ell" in "Hello"                   # True     (`in` works for substring, list, dict keys, set)
"Hello"[1:4]                       # 'ell'    slicing
"Hello"[::-1]                      # 'olleH'

query = """
    SELECT *
    FROM users
"""                                # triple quotes: multi-line strings
```

## Conditionals

```python
if score >= 90:
    grade = "A"
elif score >= 80:
    grade = "B"
else:
    grade = "C"

label = "adult" if age >= 18 else "minor"      # ternary

if 0 < x < 10:                                  # chained comparisons work
    ...

if name and name.strip():                       # short-circuit like JS
    ...

port = config.get("port") or 8000               # `or` returns an operand, like JS ||
```

## Loops

There is **no C-style `for (i=0; i<n; i++)`**. You iterate over things.

```python
for i in range(5):              # 0,1,2,3,4
    print(i)

for i in range(2, 10, 3):       # start, stop (exclusive), step -> 2,5,8
    ...

for item in items:              # directly over elements
    ...

for i, item in enumerate(items, start=1):     # index + value
    ...

for a, b in zip(names, ages):                 # parallel iteration
    ...

for key, value in config.items():             # dicts
    ...

while queue:
    node = queue.pop()
    if node.done:
        break
    if node.skip:
        continue
```

**`for ... else`** runs the `else` only if the loop was **not** ended by `break`:

```python
for user in users:
    if user.id == target:
        print("found")
        break
else:
    print("not found")
```

## `match` (structural pattern matching, 3.10+)

```python
match response.status_code:
    case 200 | 201:
        print("ok")
    case 404:
        print("missing")
    case code if code >= 500:
        print("server error")
    case _:
        print("other")

match command.split():
    case ["go", direction]:
        move(direction)
    case ["quit"]:
        quit()
    case [first, *rest]:
        print(first, rest)
```

It is far more powerful than `switch`, but you'll still see plenty of `if/elif` chains in real code.

## Walrus operator

```python
if (n := len(items)) > 10:       # assign and test in one expression
    print(f"too many: {n}")

while chunk := f.read(1024):     # classic loop-and-read idiom
    process(chunk)
```

## Exercises (Part 2)

1. Write FizzBuzz using `for`, `range`, and `elif`.
2. Given `names = ["a","b","c"]` and `ages = [1,2,3]`, build the dict `{"a":1,"b":2,"c":3}` using `zip` and `dict(...)`.
3. Reverse a string and test if it's a palindrome, ignoring case, in one line.

---

# Part 3: Data Structures

## list (JS array / `std::vector`)

```python
nums = [3, 1, 2]
nums.append(4)              # add to end
nums.extend([5, 6])         # add many
nums.insert(0, 99)          # insert at index
last = nums.pop()           # remove and return last (nums.pop(0) for first, O(n))
nums.remove(99)             # remove first matching VALUE
nums.sort()                 # in place, returns None  <- classic bug: x = nums.sort()
ordered = sorted(nums)      # returns a NEW list
len(nums)                   # length is a function, not .length

nums[0]                     # first
nums[-1]                    # last (negative indexes count from the end)
nums[1:3]                   # slice [1, 3)   -> new list
nums[:2]                    # first two
nums[::2]                   # every second item
nums[::-1]                  # reversed copy
```

## tuple (immutable list)

```python
point = (10, 20)
x, y = point                # unpacking
single = (1,)               # the trailing comma makes it a tuple
# point[0] = 5              # TypeError: tuples are immutable
```

Use tuples for fixed-size records and as dict keys. Functions that "return multiple values" return a tuple.

## dict (JS object / `unordered_map`, insertion-ordered)

```python
user = {"name": "Ada", "age": 30}

user["name"]                    # 'Ada'  (KeyError if missing)
user.get("email")               # None   (no error)
user.get("email", "n/a")        # default
user["email"] = "a@x.com"       # add/update
del user["age"]
"name" in user                  # True (checks KEYS)

for k, v in user.items(): ...
user.keys(); user.values()

user.setdefault("tags", []).append("admin")      # get-or-create

merged = {**defaults, **overrides}               # like JS spread, right side wins
merged = defaults | overrides                    # 3.9+
```

Dict keys must be **hashable** (immutable): strings, numbers, tuples of those. Not lists or dicts.

## set

```python
a = {1, 2, 3}
b = {3, 4}
a | b      # union          {1, 2, 3, 4}
a & b      # intersection   {3}
a - b      # difference     {1, 2}
a ^ b      # symmetric diff {1, 2, 4}
3 in a     # O(1) membership test
unique = set(items)
empty = set()               # NOT {} (that is an empty dict)
```

## Comprehensions (you will see these everywhere)

```python
squares = [x * x for x in range(10)]
evens   = [x for x in range(10) if x % 2 == 0]
names   = [u["name"] for u in users if u["active"]]

by_id   = {u["id"]: u for u in users}           # dict comprehension
cities  = {u["city"] for u in users}            # set comprehension

total   = sum(x * x for x in range(1000))       # generator expression (lazy, no list built)
any_admin = any(u["role"] == "admin" for u in users)
all_ok    = all(r.ok for r in results)

pairs = [(a, b) for a in "xy" for b in (1, 2)]  # nested: reads left to right like nested for loops
```

Read `[EXPR for X in ITERABLE if COND]` as: "EXPR, for each X in ITERABLE, where COND".

## Unpacking and spreading

```python
a, b = b, a                          # swap, no temp variable
first, *rest = [1, 2, 3, 4]          # first=1, rest=[2,3,4]
head, *_, tail = items               # _ means "I'm ignoring this"

args = [1, 2]
kwargs = {"sep": "-"}
print(*args, **kwargs)               # spread a list as positional args, a dict as keyword args
```

## Copying

```python
shallow = list(original)        # or original[:], original.copy()
import copy
deep = copy.deepcopy(original)  # copies nested structures too
```

## Sorting and `key=`

```python
users.sort(key=lambda u: u["age"])                       # ascending by age
users.sort(key=lambda u: u["age"], reverse=True)
sorted(users, key=lambda u: (u["last"], u["first"]))     # multi-key via tuple
```

## `collections` you'll meet

```python
from collections import defaultdict, Counter, deque

groups = defaultdict(list)
for u in users:
    groups[u["city"]].append(u)         # no "if key not in" dance

Counter("mississippi").most_common(2)   # [('i', 4), ('s', 4)]

q = deque([1, 2, 3])
q.appendleft(0); q.popleft()            # O(1) at both ends (list.pop(0) is O(n))
```

## Exercises (Part 3)

1. Given a list of words, build a dict of `{word: length}` with a comprehension.
2. Group a list of `{"name":..., "city":...}` dicts by city using `defaultdict`.
3. Find duplicates in a list in O(n) using a `set`.
4. Flatten `[[1,2],[3],[4,5]]` using a comprehension.

---

# Part 4: Functions, Decorators, Generators, Context Managers

This part is the most important for reading FastAPI and Django code.

## Defining functions

```python
def greet(name, greeting="Hello"):
    """Docstring: shown by help(greet) and IDE tooltips."""
    return f"{greeting}, {name}!"

greet("Ada")                          # 'Hello, Ada!'
greet("Ada", greeting="Hi")           # keyword argument
greet(greeting="Hi", name="Ada")      # order doesn't matter with keywords
```

A function with no `return` returns `None`. Returning `a, b` returns the tuple `(a, b)`.

## `*args` and `**kwargs`

```python
def log(message, *args, **kwargs):
    # args   -> tuple of extra positional arguments
    # kwargs -> dict of extra keyword arguments
    print(message, args, kwargs)

log("hi", 1, 2, user="ada", debug=True)
# hi (1, 2) {'user': 'ada', 'debug': True}

def wrapper(*args, **kwargs):          # "accept anything, pass it all along"
    return real_function(*args, **kwargs)
```

You'll see `*args, **kwargs` in decorators, class constructors that call `super().__init__(*args, **kwargs)`, and Django code constantly.

## Keyword-only and positional-only parameters

```python
def connect(host, port, *, timeout=5, retries=3):
    # everything after * MUST be passed by keyword
    ...

connect("db", 5432, timeout=10)        # ok
# connect("db", 5432, 10)              # TypeError

def power(base, exp, /):               # everything before / is positional-only
    ...
```

## The mutable default argument trap

```python
def add_item(item, bucket=[]):         # BUG: the list is created ONCE, at definition time
    bucket.append(item)
    return bucket

add_item(1)   # [1]
add_item(2)   # [1, 2]   <- surprise! shared between calls

def add_item(item, bucket=None):       # correct pattern
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket
```

## Functions are objects

```python
def square(x): return x * x

fn = square                    # no parentheses: reference, not a call
fn(4)                          # 16

ops = {"sq": square, "neg": lambda x: -x}
ops["neg"](5)                  # -5

list(map(square, [1, 2, 3]))                 # [1, 4, 9], but a comprehension is more idiomatic
list(filter(lambda x: x > 1, [1, 2, 3]))     # [2, 3]
```

`lambda` is limited to a single expression, so use `def` for anything bigger.

## Closures and `nonlocal`

```python
def make_counter():
    count = 0
    def inc():
        nonlocal count          # without this, `count += 1` would create a new local
        count += 1
        return count
    return inc

c = make_counter()
c(); c()                        # 1, 2
```

**Late binding gotcha** (same family as JS `var` in loops):

```python
funcs = [lambda: i for i in range(3)]
[f() for f in funcs]                       # [2, 2, 2]   <- all see the final i

funcs = [lambda i=i: i for i in range(3)]  # bind at definition time via a default
[f() for f in funcs]                       # [0, 1, 2]
```

## Decorators

A decorator is **a function that takes a function and returns a (usually wrapped) function**. The `@` syntax is just sugar.

```python
import functools
import time

def timed(func):
    @functools.wraps(func)                # preserves func.__name__, docstring, signature
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return func(*args, **kwargs)
        finally:
            elapsed = time.perf_counter() - start
            print(f"{func.__name__} took {elapsed:.3f}s")
    return wrapper

@timed
def work():
    time.sleep(0.1)

# The @timed line above is EXACTLY equivalent to:
#   work = timed(work)
```

**Decorators with arguments** are one more layer (a function that returns a decorator):

```python
def retry(times: int):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            last_error = None
            for _ in range(times):
                try:
                    return func(*args, **kwargs)
                except Exception as e:
                    last_error = e
            raise last_error
        return wrapper
    return decorator

@retry(times=3)                 # retry(3) is called FIRST and returns `decorator`
def flaky_call(): ...
```

**This is how frameworks work.** Compare with what you'll see in FastAPI and Django:

```python
@app.get("/users/{user_id}")        # app.get("/users/...") returns a decorator
def read_user(user_id: int): ...    # which REGISTERS the function in a routing table

@login_required                     # Django: wraps the view with an auth check
def dashboard(request): ...
```

A router decorator usually returns the original function unchanged and just records it as a side effect, so the function stays callable normally.

Common built-in decorators: `@property`, `@staticmethod`, `@classmethod`, `@functools.cache` / `@lru_cache` (memoization), `@dataclass`, `@contextmanager`, `@abstractmethod`.

## Iterators and generators

```python
def countdown(n):
    while n > 0:
        yield n              # pauses here, hands a value out, resumes on the next request
        n -= 1

for x in countdown(3):       # 3, 2, 1
    print(x)

gen = countdown(2)
next(gen)                    # 2
next(gen)                    # 1
# next(gen)                  # StopIteration

def read_lines(path):        # lazy: never loads the whole file into memory
    with open(path) as f:
        for line in f:
            yield line.rstrip("\n")

errors = (line for line in read_lines("app.log") if "ERROR" in line)   # generator expression
```

Generators are lazy, memory-efficient, and the foundation for **FastAPI dependencies with `yield`**, streaming responses, and Django `QuerySet` iteration.

## Context managers (`with`)

`with` guarantees setup and cleanup (C++ RAII, JS `try/finally`):

```python
with open("data.txt") as f:        # file closes automatically, even on error
    text = f.read()

with open("a.txt") as src, open("b.txt", "w") as dst:      # several at once
    dst.write(src.read())
```

Write your own by yielding inside a function decorated with `@contextmanager`:

```python
from contextlib import contextmanager

@contextmanager
def db_session():
    session = Session()
    try:
        yield session            # the `with` body runs here
        session.commit()         # body finished normally
    except Exception:
        session.rollback()       # body raised
        raise
    finally:
        session.close()          # always

with db_session() as s:
    s.add(User(name="Ada"))
```

Notice the `try / yield / finally` shape. **FastAPI's `get_db` dependency uses exactly this pattern.** Django has `transaction.atomic()`, also a context manager and a decorator.

## Exercises (Part 4)

1. Write a `@log_calls` decorator that prints the function name and arguments before each call.
2. Write `@retry(times=3, exceptions=(ConnectionError,))`.
3. Write a generator `fib()` that yields Fibonacci numbers forever, then take the first 10 with `itertools.islice`.
4. Write a context manager `timer()` that prints elapsed time for the `with` body.

---

# Part 5: Classes and Objects

## The basics

```python
class User:
    count = 0                                  # CLASS attribute: shared by all instances

    def __init__(self, name: str, email: str):  # constructor (called after the object is created)
        self.name = name                       # INSTANCE attributes are created by assigning to self
        self.email = email
        User.count += 1

    def __repr__(self):                        # unambiguous string, used in debugging and the REPL
        return f"User(name={self.name!r}, email={self.email!r})"

    @property
    def domain(self):                          # accessed like an attribute: user.domain
        return self.email.split("@")[1]

    @classmethod
    def from_dict(cls, data: dict):            # alternative constructor, receives the CLASS
        return cls(data["name"], data["email"])

    @staticmethod
    def is_valid_email(value: str) -> bool:    # a plain function that lives in the class namespace
        return "@" in value

u = User("Ada", "ada@example.com")             # no `new`
u.domain                                       # 'example.com'
User.from_dict({"name": "Bob", "email": "b@x.com"})
```

Key differences from JS and C++:

- **`self` is explicit** in every instance method's signature. You don't write it when calling.
- **No declaration of fields.** Attributes appear when you assign them (usually in `__init__`).
- **No `private`/`public`.** By convention `_name` means "internal, don't touch" and `__name` triggers name mangling. Nothing is truly enforced.
- **No method overloading.** Use default and keyword arguments.

## Inheritance and `super()`

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        raise NotImplementedError

class Dog(Animal):
    def __init__(self, name, breed):
        super().__init__(name)         # call the parent constructor
        self.breed = breed

    def speak(self):
        return f"{self.name} says woof"
```

**Multiple inheritance and mixins** are normal in Python. Django relies on them heavily (`class PostView(LoginRequiredMixin, DetailView)`). Method lookup follows the **MRO** (method resolution order), left to right: `PostView.__mro__` shows it.

## Dunder ("magic") methods

Special methods named `__x__` let your objects plug into language syntax:

| Method | Triggered by |
|---|---|
| `__init__` | `User(...)` |
| `__repr__` / `__str__` | `repr(x)` / `str(x)`, `print(x)` |
| `__eq__`, `__lt__` | `==`, `<` |
| `__hash__` | `hash(x)`, use as dict key / set member |
| `__len__` | `len(x)` |
| `__getitem__` | `x[key]` |
| `__iter__` / `__next__` | `for item in x` |
| `__contains__` | `item in x` |
| `__call__` | `x(...)` (makes an instance callable) |
| `__enter__` / `__exit__` | `with x:` |
| `__getattr__` | attribute access that fails normally (ORMs and proxies use it) |

```python
class Cart:
    def __init__(self):
        self._items = []

    def add(self, item):
        self._items.append(item)

    def __len__(self):
        return len(self._items)

    def __iter__(self):
        return iter(self._items)

cart = Cart()
cart.add("book")
len(cart)           # 1
for item in cart:   # works because of __iter__
    print(item)
```

## Duck typing

"If it walks like a duck..." Python doesn't check a type, it just calls the method. Anything with a `.read()` method works where a file is expected. This is why interfaces are optional (see `Protocol` in Part 8).

## `dataclasses`: classes that are mostly data

```python
from dataclasses import dataclass, field

@dataclass
class Order:
    id: int
    customer: str
    items: list[str] = field(default_factory=list)   # mutable default MUST use default_factory
    total: float = 0.0

o = Order(1, "Ada")
print(o)                       # Order(id=1, customer='Ada', items=[], total=0.0)  (free __repr__)
o == Order(1, "Ada")           # True                                              (free __eq__)

@dataclass(frozen=True)        # immutable and hashable
class Point:
    x: int
    y: int
```

`@dataclass` reads the **annotations** in the class body and generates `__init__`, `__repr__`, and `__eq__`. Hold that thought. **Pydantic models (FastAPI) and Django-style declarative classes follow the same "class body describes the shape" idea.**

## Enums

```python
from enum import Enum

class Status(str, Enum):         # also a str, so it serializes to JSON naturally
    ACTIVE = "active"
    BANNED = "banned"

Status("active") is Status.ACTIVE      # True
Status.ACTIVE.value                    # 'active'
# 3.11+ also has enum.StrEnum, which does the same thing more cleanly
```

## Abstract classes and Protocols

```python
from abc import ABC, abstractmethod

class Repository(ABC):
    @abstractmethod
    def get(self, id: int): ...

# Repository() -> TypeError: can't instantiate abstract class
```

A `Protocol` (Part 8) describes the shape structurally without inheritance, closer to a Go or TypeScript interface.

## Exercises (Part 5)

1. Build a `BankAccount` class with `deposit`, `withdraw` (raise `ValueError` on overdraft) and a `balance` property.
2. Make a `Money` dataclass that supports `+` by implementing `__add__`.
3. Make a class `Countdown` that is iterable using `__iter__` and `__next__`.
4. Print `class A: ...; class B(A): ...; class C(A): ...; class D(B, C): ...` then `D.__mro__`.

---
# Part 6: Modules, Packages, and Imports

## Basics

- A **module** is a `.py` file. Its name is the filename without `.py`.
- A **package** is a folder of modules, normally with an `__init__.py` (it can be empty; it runs when the package is imported).
- Importing a module **executes it once** and caches it in `sys.modules`. Importing it again anywhere reuses the same object (that's why a module works as a simple singleton).

```python
import os                          # use as os.getcwd()
import numpy as np                 # alias
from pathlib import Path           # pull a name in directly
from app.models import User, Order # from a package's submodule
from app import models             # import the submodule itself

# Relative imports (inside a package). The dot means "this package".
from . import utils                # sibling module
from .models import User           # sibling module's name
from ..core.config import settings # one package up

from os.path import *              # AVOID star imports: pollutes the namespace
```

Prefer **absolute imports** (`from app.models import User`) in application code. Relative imports are common inside Django apps and libraries.

## How Python finds modules

Python searches `sys.path`: the script's directory, installed packages (site-packages of your venv), then the standard library. Most "ModuleNotFoundError" problems are one of:

1. The venv isn't activated (the package isn't installed where you're running).
2. You ran a file inside a package directly. Run it as a module from the project root instead: `python -m app.main`, not `python app/main.py`.
3. A filename shadows a library (you named your file `random.py` or `email.py`).

## Circular imports

`a.py` imports `b.py` which imports `a.py` → an `ImportError` or a half-initialized module. Fixes, best first:

```python
# 1. Restructure: move the shared piece to a third module both import.

# 2. Import inside the function that needs it (delays the import until call time)
def process(order):
    from app.billing import charge
    return charge(order)

# 3. For type hints only, import under TYPE_CHECKING (never runs at runtime)
from __future__ import annotations
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from app.models import Order

def total(order: Order) -> float: ...
```

Django avoids many circular imports by letting you reference models by string: `ForeignKey("shop.Order", ...)`.

## The standard library you'll use constantly

| Module | Use |
|---|---|
| `pathlib` | File paths: `Path("data") / "x.json"`, `.read_text()`, `.exists()` |
| `json` | `json.loads(s)`, `json.dumps(obj, indent=2)` |
| `datetime` | Dates and times (see the note below) |
| `os`, `os.environ` | Environment variables: `os.environ.get("DB_URL")` |
| `logging` | Structured logs (Part 10) |
| `re` | Regular expressions |
| `itertools`, `functools` | `chain`, `islice`, `groupby`; `lru_cache`, `partial`, `wraps` |
| `collections` | `defaultdict`, `Counter`, `deque` |
| `typing` | Type hints (Part 8) |
| `asyncio` | Async runtime (Part 9) |
| `uuid`, `secrets`, `hashlib` | IDs, secure random tokens, hashing |
| `sqlite3` | Built-in embedded database, great for learning |
| `subprocess`, `argparse` | Shell commands, CLI parsing |
| `contextlib`, `dataclasses`, `enum`, `abc` | Language-level helpers |

**Dates:** prefer timezone-aware UTC datetimes everywhere in backends.

```python
from datetime import datetime, timezone, timedelta

now = datetime.now(timezone.utc)              # aware: good
# datetime.utcnow()                           # naive: deprecated, avoid
expires = now + timedelta(minutes=15)
now.isoformat()                               # '2026-10-14T09:30:00.123456+00:00'
```

## Exercises (Part 6)

1. Create a package `shop/` with `models.py` and `services.py`, where services imports from models. Run it with `python -m shop.services`.
2. Deliberately create a circular import, read the error, then fix it with a function-level import.
3. Write a script that reads a JSON file with `pathlib` and prints the 3 most common values of a field using `Counter`.

---

# Part 7: Exceptions

```python
try:
    value = int(text)
except ValueError as e:                  # specific exceptions first
    print(f"bad number: {e}")
except (TypeError, KeyError):            # several at once
    ...
else:
    print("no exception happened")       # runs only if the try body succeeded
finally:
    print("always runs")                 # cleanup
```

```python
raise ValueError("amount must be positive")

class InsufficientFunds(Exception):                 # custom exceptions inherit Exception
    def __init__(self, needed: float, available: float):
        super().__init__(f"need {needed}, have {available}")
        self.needed = needed
        self.available = available

try:
    save(order)
except DatabaseError as err:
    raise OrderFailed("could not save order") from err    # chain: keeps the original cause visible

try:
    ...
except Exception:
    logger.exception("unexpected failure")   # logs the full traceback
    raise                                    # bare raise re-raises the same exception
```

Guidelines:

- **Never** use a bare `except:` or swallow errors silently (`except Exception: pass`).
- Python favors **EAFP** ("easier to ask forgiveness than permission"): try it, catch the failure, instead of checking first.

```python
# EAFP (idiomatic)
try:
    value = config["timeout"]
except KeyError:
    value = 30
# (but config.get("timeout", 30) is simpler still)
```

- `assert` is for debugging internal invariants and is stripped with `-O`. Never use it to validate user input.

**In frameworks:** you raise exceptions and the framework converts them into HTTP responses.

```python
# FastAPI
raise HTTPException(status_code=404, detail="User not found")

@app.exception_handler(InsufficientFunds)            # map a custom exception to a response
async def insufficient_funds_handler(request, exc):
    return JSONResponse(status_code=409, content={"error": str(exc)})

# Django
from django.http import Http404
raise Http404("No such book")                         # or use get_object_or_404(...)
```

## Exercises (Part 7)

1. Write `parse_age(text)` that raises `ValueError` for non-numeric or negative input, and a caller that handles both.
2. Create a custom `NotFound` exception and re-raise a lower-level `KeyError` as `NotFound` using `from`.

---

# Part 8: Type Hints (the key to FastAPI and Pydantic)

## The big idea

Type hints are **annotations the interpreter ignores at runtime**. They exist for IDEs, linters, and type checkers (`mypy`, `pyright`).

```python
def add(a: int, b: int) -> int:
    return a + b

add("x", "y")      # runs fine, returns 'xy'. Python does NOT enforce hints.
```

**But frameworks read the hints at runtime and act on them.** That's the magic behind FastAPI, Pydantic, and dataclasses. See for yourself:

```python
import inspect

def handler(user_id: int, q: str | None = None):
    ...

print(inspect.signature(handler))
# (user_id: int, q: str | None = None)

import typing
print(typing.get_type_hints(handler))
# {'user_id': <class 'int'>, 'q': str | None}
```

FastAPI inspects exactly this information to decide: "`user_id` is an `int`, so I'll parse and validate it. `q` is optional, so it's an optional query parameter." **No annotations, no magic.**

## Syntax tour (modern, 3.10+)

```python
name: str = "Ada"
ages: list[int] = [1, 2, 3]
scores: dict[str, float] = {"math": 9.5}
point: tuple[int, int] = (1, 2)
tags: set[str] = set()
maybe: str | None = None                # was Optional[str]
number: int | float = 3
callback: Callable[[int, str], bool]    # from typing import Callable
mode: Literal["r", "w"] = "r"           # only these exact values
items: list[dict[str, Any]] = []        # Any = opt out of checking

def first(xs: list[int]) -> int | None:
    return xs[0] if xs else None

def log(msg: str) -> None: ...           # returns nothing
```

## Common typing tools

```python
from typing import Any, Callable, Literal, TypedDict, Protocol, Annotated, TypeVar, Generic, Iterable

class UserDict(TypedDict):               # a dict with known keys (static checking only)
    id: int
    name: str

class SupportsClose(Protocol):           # structural typing: anything with .close() qualifies
    def close(self) -> None: ...

def shutdown(resource: SupportsClose) -> None:
    resource.close()

# Generics (3.12 syntax; older code uses TypeVar)
def first_item[T](xs: list[T]) -> T:
    return xs[0]

# Annotated attaches EXTRA metadata to a type. FastAPI uses this heavily:
UserId = Annotated[int, "must be positive"]
```

## Pydantic: hints that validate at runtime

```python
from pydantic import BaseModel, Field, ValidationError

class Item(BaseModel):
    name: str
    price: float = Field(gt=0)
    tags: list[str] = []              # Pydantic copies defaults per instance (unlike plain classes)

Item(name="pen", price="1.5")         # coerces the string "1.5" into the float 1.5
Item.model_validate({"name": "pen", "price": 2})   # from a dict
item = Item(name="pen", price=2)
item.model_dump()                     # back to a plain dict
item.model_dump_json()                # JSON string

try:
    Item(name="pen", price=-1)
except ValidationError as e:
    print(e)                          # structured, readable errors (FastAPI returns these as a 422)
```

Compare the three "classes described by annotations" you will keep meeting:

| Tool | Reads annotations to... | Used in |
|---|---|---|
| `@dataclass` | generate `__init__`, `__eq__`, `__repr__` | plain Python code |
| Pydantic `BaseModel` | **validate and convert data**, produce JSON schemas | FastAPI request/response bodies, settings |
| Django `models.Model` | uses **field objects** (`CharField(...)`), not annotations | database tables |

## Checking types

```bash
uv add --dev mypy        # or: pip install mypy   (pyright is another popular choice)
mypy app/
```

Gradual typing is fine: annotate function signatures first, because that's where most of the value is.

## Exercises (Part 8)

1. Annotate a function `parse_users(rows)` that takes `list[dict[str, str]]` and returns `list[User]`.
2. Build a Pydantic model `SignupRequest` (email must contain `@`, password min length 8, age optional ≥ 13). Try valid and invalid inputs and read the errors.
3. Use `inspect.signature` and `typing.get_type_hints` on a function of yours, then write a tiny function that prints "param name → type" for any function (this is the core trick FastAPI uses).

---

# Part 9: async / await

## Coming from JS

You already understand the concept: a single-threaded **event loop** that runs many tasks cooperatively and switches when one hits `await` on I/O. Python's version is `asyncio`.

| JavaScript | Python |
|---|---|
| `async function f()` | `async def f():` |
| `await promise` | `await coroutine_or_task` |
| `Promise.all([...])` | `await asyncio.gather(...)` |
| `new Promise` / `setTimeout` | `asyncio.sleep(...)`, `asyncio.Future` |
| event loop is implicit (always running) | you start it: `asyncio.run(main())` |
| calling an async function **starts it immediately** | calling `f()` returns a **coroutine object that does nothing** until awaited or scheduled |
| `fetch` | `httpx.AsyncClient`, `aiohttp` |

```python
import asyncio

async def fetch(name: str, delay: float) -> str:
    await asyncio.sleep(delay)          # yields control to the loop while "waiting"
    return f"{name} done"

async def main():
    # Sequential: ~2 seconds
    a = await fetch("a", 1)
    b = await fetch("b", 1)

    # Concurrent: ~1 second
    a, b = await asyncio.gather(fetch("a", 1), fetch("b", 1))

    # Structured concurrency (3.11+): cancels siblings if one fails
    async with asyncio.TaskGroup() as tg:
        t1 = tg.create_task(fetch("x", 1))
        t2 = tg.create_task(fetch("y", 1))
    print(t1.result(), t2.result())

asyncio.run(main())                      # entry point, called once at the top
```

## The #1 rule: never block the event loop

One blocking call inside an `async def` freezes **every** request the server is handling.

```python
async def bad():
    time.sleep(2)                 # BLOCKS the whole loop
    requests.get(url)             # blocking HTTP library: BLOCKS
    heavy_cpu_work()              # BLOCKS

async def good():
    await asyncio.sleep(2)                           # non-blocking
    async with httpx.AsyncClient() as client:
        r = await client.get(url)                    # non-blocking
    result = await asyncio.to_thread(blocking_function, arg)   # offload blocking code to a thread
```

Also: `await` only works inside `async def`, and async code needs **async-capable libraries** (async DB drivers like `asyncpg`, async SQLAlchemy sessions, `httpx`).

`async with` and `async for` exist for async context managers and async iterators:

```python
async with session.begin():
    ...
async for message in websocket:
    ...
```

## Threads, the GIL, and scaling

CPython has a **GIL** (global interpreter lock): only one thread executes Python bytecode at a time. So:

- **I/O-bound** work (HTTP, DB): async or threads both work well.
- **CPU-bound** work: threads don't help. Use multiple processes (multiple server workers, `multiprocessing`, or a task queue like Celery).

This is similar to Node: scale out by running **multiple worker processes** (`uvicorn --workers 4`, or `gunicorn -w 4`).

## What it means in the frameworks

- **FastAPI** supports both styles in the same app:
  - `async def` endpoint → runs directly on the event loop. Use it only with non-blocking libraries.
  - plain `def` endpoint → FastAPI runs it **in a threadpool**, so blocking code is fine there. If unsure, a plain `def` is the safer default.
- **Django** is traditionally synchronous (WSGI). It has growing async support (`async def` views, ASGI), but most projects and the ORM are used synchronously. Don't assume async everywhere.

## Exercises (Part 9)

1. Write `main()` that fetches 5 fake URLs (`asyncio.sleep(random)`) sequentially, then with `gather`. Print the timing difference.
2. Add a `time.sleep(1)` inside a coroutine running alongside others and observe how it stalls everything. Fix it with `asyncio.to_thread`.
3. Add a timeout: `async with asyncio.timeout(2): await slow()` and catch `TimeoutError`.

---

# Part 10: Backend Essentials

## Configuration and secrets

Never hardcode secrets. Read them from environment variables (a `.env` file in dev).

```python
# FastAPI-style settings with pydantic-settings (typed, validated, loads .env)
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    database_url: str
    secret_key: str
    debug: bool = False

settings = Settings()      # fails fast at startup if a required variable is missing
```

```python
# Django style: plain settings.py, usually reading os.environ
import os
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = os.environ.get("DEBUG", "0") == "1"
```

## Logging (instead of `print`)

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger(__name__)      # one logger per module, named after the module

logger.info("created user %s", user_id)   # pass args, don't pre-format (lazy formatting)
logger.warning("slow query: %.2fs", elapsed)
logger.exception("payment failed")        # inside an except block, includes the traceback
```

## Making HTTP calls

```python
import httpx

r = httpx.get("https://api.example.com/items", params={"q": "pen"}, timeout=10)
r.raise_for_status()                      # raises on 4xx/5xx
data = r.json()

async with httpx.AsyncClient(timeout=10) as client:       # async version
    r = await client.post(url, json={"name": "pen"})
```

Always set a **timeout**. The default behavior of "wait forever" takes down production systems.

(`httpx` for your own outbound calls is unaffected by the `TestClient` note in the testing section below. The two are separate concerns.)

## Testing with `pytest`

```python
# tests/test_math.py: files named test_*.py, functions named test_*
import pytest

def test_add():
    assert add(1, 2) == 3               # plain `assert`, pytest explains failures nicely

def test_divide_by_zero():
    with pytest.raises(ZeroDivisionError):
        divide(1, 0)

@pytest.mark.parametrize("a,b,expected", [(1, 2, 3), (0, 0, 0), (-1, 1, 0)])
def test_add_cases(a, b, expected):
    assert add(a, b) == expected

@pytest.fixture                          # fixtures are injected BY PARAMETER NAME
def user():
    return User(name="Ada")

def test_user_name(user):                # pytest sees the parameter `user` and supplies the fixture
    assert user.name == "Ada"
```

Notice the **dependency injection by parameter name**. FastAPI's `Depends` and pytest fixtures follow the same philosophy.

**Testing a FastAPI app:**

`TestClient` needs an HTTP client library installed. Current Starlette (which FastAPI is built on) builds it on **`httpx2`**, so install `pytest` and `httpx2`. Older tutorials say `httpx`, which still works but prints a `StarletteDeprecationWarning`. Check which versions your project pins.

```bash
uv add --dev pytest httpx2        # or: pip install pytest httpx2
```

```python
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_create_and_get_user():
    r = client.post("/users", json={"name": "Ada", "email": "ada@example.com"})
    assert r.status_code == 201
    user_id = r.json()["id"]

    r = client.get(f"/users/{user_id}")
    assert r.status_code == 200
    assert r.json()["name"] == "Ada"
```

**Testing Django:** `python manage.py test` runs `django.test.TestCase` classes (each test in a rolled-back transaction, against a throwaway test database), or use `pytest-django`.

## Quality tooling

| Tool | Purpose |
|---|---|
| `ruff` | Very fast linter + formatter (replaces flake8, isort, much of black) |
| `black` | Opinionated formatter (if you don't use ruff format) |
| `mypy` / `pyright` | Static type checking |
| `pytest` + `pytest-cov` | Tests and coverage |
| `pre-commit` | Run the above before each commit |

---

# Part 11: Reading FastAPI Code

## The mental model

FastAPI = **Starlette** (web toolkit, ASGI) + **Pydantic** (validation) + **type hints used as the API contract**. You declare *what your function needs* via its signature, and the framework builds the request handling around it. Run with an ASGI server, **Uvicorn**.

```mermaid
sequenceDiagram
    participant C as Client
    participant U as Uvicorn (ASGI server)
    participant F as FastAPI app
    participant D as Dependencies
    participant H as Your handler function

    C->>U: HTTP request
    U->>F: ASGI call
    F->>F: match the route, inspect the handler signature
    F->>D: resolve Depends (db session, current user, ...)
    D-->>F: dependency values
    F->>F: parse and validate path, query, header, body via Pydantic
    alt validation fails
        F-->>C: 422 with a detailed error list
    else valid
        F->>H: call handler with typed arguments
        H-->>F: return value
        F->>F: filter and serialize through response_model
        F-->>C: JSON response
    end
    Note over D,F: yield-based dependencies run their cleanup after the response is sent
```

## A complete small app, annotated

```python
# app/main.py
from typing import Annotated
from fastapi import FastAPI, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

app = FastAPI(title="Users API")                    # the application object (an ASGI callable)


# ---------- Schemas: describe data crossing the HTTP boundary ----------
class UserCreate(BaseModel):                        # request BODY shape
    name: str = Field(min_length=1, max_length=50)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+$")
    age: int | None = Field(default=None, ge=0, le=150)   # optional, validated

class UserOut(BaseModel):                           # RESPONSE shape (anything else is dropped)
    id: int
    name: str
    email: str


# ---------- Fake storage (stands in for a database) ----------
class UserRepo:
    def __init__(self) -> None:
        self._users: dict[int, dict] = {}
        self._next_id = 1

    def create(self, data: UserCreate) -> dict:
        user = {"id": self._next_id, **data.model_dump()}
        self._users[user["id"]] = user
        self._next_id += 1
        return user

    def get(self, user_id: int) -> dict | None:
        return self._users.get(user_id)

    def list_all(self, limit: int, offset: int) -> list[dict]:
        return list(self._users.values())[offset : offset + limit]


_repo = UserRepo()

def get_repo() -> UserRepo:                         # a DEPENDENCY: just a function
    return _repo

RepoDep = Annotated[UserRepo, Depends(get_repo)]    # reusable alias, "inject get_repo()'s result"


# ---------- Endpoints ----------
@app.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_user(payload: UserCreate, repo: RepoDep):
    #                 ^ Pydantic model  -> read from the JSON BODY and validated
    #                                ^ Depends -> resolved by FastAPI, not by the caller
    return repo.create(payload)                     # dict is filtered through UserOut


@app.get("/users/{user_id}", response_model=UserOut)
async def read_user(user_id: int, repo: RepoDep):
    #                ^ name appears in the path "{user_id}" -> PATH parameter, parsed to int
    user = repo.get(user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.get("/users", response_model=list[UserOut])
async def list_users(
    repo: RepoDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,   # simple type, not in path -> QUERY parameter
    offset: int = 0,                                    # /users?limit=10&offset=20
):
    return repo.list_all(limit, offset)
```

Run it and open the **auto-generated interactive docs**:

```bash
uvicorn app.main:app --reload
#       ^^^^^^^^ ^^^
#       module path : variable name of the FastAPI() instance
# http://127.0.0.1:8000/docs      (Swagger UI)
# http://127.0.0.1:8000/openapi.json
```

## The rule for "where does this parameter come from?"

When you read any FastAPI handler, classify each parameter by this decision list:

| If the parameter... | FastAPI treats it as |
|---|---|
| has a name that appears in the path (`/users/{user_id}`) | **Path** parameter |
| has a Pydantic model (or `dict`/`list` body) type | Request **body** (JSON) |
| has a simple type (`int`, `str`, `bool`...) and isn't in the path | **Query** parameter |
| is wrapped with `Depends(...)` | **Dependency**, result is injected |
| is wrapped with `Header(...)`, `Cookie(...)`, `Form(...)`, `File(...)` | That specific source |
| is typed `Request` / `Response` / `BackgroundTasks` | The raw object / helper |

Defaults make a parameter optional. `= ...` or no default makes it required.

## Dependencies with `yield` (the DB-session pattern)

```python
from sqlalchemy.orm import Session

def get_db():                         # a generator = setup / teardown (Part 4)
    db = SessionLocal()
    try:
        yield db                      # the endpoint runs while we're paused here
    finally:
        db.close()                    # cleanup runs after the response

DbDep = Annotated[Session, Depends(get_db)]

@app.get("/users/{user_id}")
def read_user(user_id: int, db: DbDep):
    ...
```

Dependencies can depend on other dependencies (a tree), which is how authentication is built:

```python
def get_current_user(token: Annotated[str, Depends(oauth2_scheme)], db: DbDep) -> User:
    ...   # decode the token, load the user, raise HTTPException(401) if invalid

CurrentUser = Annotated[User, Depends(get_current_user)]

@app.get("/me")
def me(user: CurrentUser):
    return user
```

(Connect this to the OAuth 2.0, Refresh Token, and OIDC guides: this is where token validation plugs into a FastAPI app.)

## The usual database layer: SQLAlchemy 2.x style

```python
from sqlalchemy import String, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, Session

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    email: Mapped[str] = mapped_column(String(255), unique=True)

# Query
stmt = select(User).where(User.email == email)
user = db.execute(stmt).scalar_one_or_none()      # one row or None

# Insert
db.add(User(name="Ada", email="ada@example.com"))
db.commit()
```

Notice `User.email == email` doesn't return a bool: SQLAlchemy overloads `==` (via `__eq__`) to build a SQL expression. That's operator overloading from Part 5 in action. **Alembic** is the migration tool that pairs with SQLAlchemy (`alembic revision --autogenerate`, `alembic upgrade head`).

## Structuring a bigger app with routers

```python
# app/routers/users.py
from fastapi import APIRouter
router = APIRouter(prefix="/users", tags=["users"])

@router.get("/{user_id}")
async def read_user(user_id: int): ...

# app/main.py
from app.routers import users
app.include_router(users.router)
```

## Other things you'll meet in FastAPI code

- `lifespan` context manager: startup/shutdown logic (open and close connection pools).
- `BackgroundTasks`: run something after the response is returned.
- Middleware (`@app.middleware("http")`): wrap every request (logging, CORS via `CORSMiddleware`).
- `response_model_exclude_unset`, `model_config = ConfigDict(from_attributes=True)` (lets Pydantic read ORM objects).
- `async def` vs `def` handlers (Part 9).

## Exercises (Part 11)

1. Run the app above. Hit `/docs`, create a user, fetch it, then send an invalid email and read the 422 body.
2. Add `PATCH /users/{user_id}` with a model where every field is optional, and `DELETE` returning 204.
3. Replace the in-memory repo with SQLite via SQLAlchemy. Make `get_db` a `yield` dependency.
4. Write three pytest tests with `TestClient`, including the 404 and 422 cases.

---

# Part 12: Reading Django Code

## The mental model

Django is **batteries-included**: ORM, migrations, admin UI, auth, forms, templates, sessions, security middleware. It follows **MTV** (Model, Template, View), which is what other frameworks call MVC. You configure much of it declaratively in `settings.py`, and you follow strong conventions about where things live.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server (gunicorn or uvicorn)
    participant M as Middleware stack
    participant R as URL resolver (urls.py)
    participant V as View
    participant O as ORM and Database
    participant T as Template or Serializer

    C->>S: HTTP request
    S->>M: build an HttpRequest object
    M->>R: request passes through each middleware
    R->>V: match the path, call view(request, **url_params)
    V->>O: query through model classes
    O-->>V: model instances or a QuerySet
    V->>T: render a template or serialize to JSON
    T-->>V: content
    V-->>M: HttpResponse
    M-->>C: response passes back through the middleware
```

## Project setup and commands

```bash
pip install django djangorestframework
django-admin startproject mysite          # creates the project
cd mysite
python manage.py startapp blog            # creates an app (a feature module)
python manage.py makemigrations           # generate migration files from model changes
python manage.py migrate                  # apply migrations to the database
python manage.py createsuperuser          # admin login
python manage.py runserver                # dev server at http://127.0.0.1:8000
python manage.py shell                    # Python REPL with Django loaded (great for ORM experiments)
python manage.py test                     # run tests
```

`settings.py` essentials you'll see every time:

```python
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "rest_framework",         # third-party
    "blog",                   # YOUR app must be registered here or its models are ignored
]
MIDDLEWARE = [...]            # ordered list wrapped around every request
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}
ROOT_URLCONF = "mysite.urls"
```

## Models: the database layer

```python
# blog/models.py
from django.db import models

class Author(models.Model):
    name = models.CharField(max_length=100)

    def __str__(self):                     # shown in the admin and the shell
        return self.name

class Book(models.Model):
    title = models.CharField(max_length=200)
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="books")
    published = models.DateField(null=True, blank=True)    # null: DB level, blank: form validation level
    tags = models.ManyToManyField("Tag", blank=True)

    class Meta:                            # inner class = options for the model (a Django convention)
        ordering = ["-published"]
        indexes = [models.Index(fields=["title"])]

    def __str__(self):
        return self.title
```

**What's happening in Python terms:**

- `class Book(models.Model)` uses a **metaclass**: when the class is created, Django scans the class body, finds the `CharField`/`ForeignKey` objects, and builds table metadata. Class attributes become **columns**, unlike a normal class where they'd be shared values.
- Every model gets an auto `id` primary key and an `objects` **manager** (`Book.objects`).
- `makemigrations` diffs your models against the last migration and writes a migration file. `migrate` runs it. Always commit migration files.

## The ORM (QuerySets)

```python
# Create
author = Author.objects.create(name="Le Guin")
Book.objects.create(title="A Wizard of Earthsea", author=author)

# Read
Book.objects.all()
Book.objects.get(pk=1)                             # exactly one or raises DoesNotExist / MultipleObjectsReturned
Book.objects.filter(title__icontains="wizard")     # double underscore = field lookup
Book.objects.filter(author__name="Le Guin")        # traverse relations with __
Book.objects.exclude(published__isnull=True)
Book.objects.filter(published__year__gte=1990).order_by("-published")[:10]   # slicing = LIMIT

# Update / delete
Book.objects.filter(author=author).update(published=date(1968, 1, 1))
book.delete()

# Complex logic
from django.db.models import Q, F, Count
Book.objects.filter(Q(title__startswith="A") | Q(title__startswith="B"))
Author.objects.annotate(n=Count("books")).filter(n__gt=3)
Book.objects.update(views=F("views") + 1)          # atomic increment in SQL

# Avoid the N+1 query problem
Book.objects.select_related("author")              # SQL JOIN for forward ForeignKey/OneToOne
Author.objects.prefetch_related("books")           # second query + join in Python for reverse/M2M
```

**QuerySets are lazy.** Building them runs no SQL. SQL executes when you iterate, slice with a step, call `list()`, `len()`, `bool()`, `.get()`, `.first()`, `.exists()`, `.count()`. They are **chainable** and cache their results once evaluated. When reading Django code, ask "where does this actually get evaluated?".

## Views and URLs

```python
# blog/views.py (function-based view)
from django.shortcuts import get_object_or_404, render

def book_detail(request, pk):                       # `request` always first, url params after
    book = get_object_or_404(Book.objects.select_related("author"), pk=pk)
    return render(request, "blog/book_detail.html", {"book": book})

# class-based view: Django generates behavior, you override small pieces
from django.views.generic import ListView

class BookListView(ListView):
    model = Book
    paginate_by = 20
    template_name = "blog/book_list.html"
    context_object_name = "books"
```

```python
# blog/urls.py
from django.urls import path
from . import views

urlpatterns = [
    path("books/", views.BookListView.as_view(), name="book-list"),   # CBVs need .as_view()
    path("books/<int:pk>/", views.book_detail, name="book-detail"),   # <int:pk> becomes the pk argument
]

# mysite/urls.py
from django.urls import include, path
urlpatterns = [
    path("admin/", admin.site.urls),
    path("blog/", include("blog.urls")),            # prefix + delegate to the app's urls
]
```

`name="book-detail"` lets you generate URLs without hardcoding: `reverse("book-detail", args=[3])` or `{% url 'book-detail' book.pk %}` in templates.

## Building JSON APIs: Django REST Framework (DRF)

Plain Django renders HTML. For APIs the standard add-on is DRF.

```python
# blog/serializers.py: like Pydantic schemas, but for Django models
from rest_framework import serializers
from .models import Book

class BookSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.name", read_only=True)

    class Meta:
        model = Book
        fields = ["id", "title", "author", "author_name", "published"]

    def validate_title(self, value):                 # validate_<field> hooks
        if "spam" in value.lower():
            raise serializers.ValidationError("no spam titles")
        return value

# blog/api.py
from rest_framework import viewsets, routers

class BookViewSet(viewsets.ModelViewSet):            # gives list/retrieve/create/update/destroy for free
    queryset = Book.objects.select_related("author")
    serializer_class = BookSerializer

router = routers.DefaultRouter()
router.register("books", BookViewSet)                # auto-generates /books/ and /books/{id}/ routes

# mysite/urls.py
urlpatterns += [path("api/", include(router.urls))]
```

For hand-written endpoints DRF has `@api_view(["GET", "POST"])` function views and `APIView` classes. Permissions and authentication are declared with `permission_classes = [IsAuthenticated]`.

## The admin

```python
# blog/admin.py
from django.contrib import admin
from .models import Author, Book

@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ["title", "author", "published"]
    search_fields = ["title", "author__name"]
    list_filter = ["published"]
```

You get a full CRUD back-office at `/admin/` from just that. Often the biggest early productivity win of Django.

## Other things you'll meet in Django code

- `signals` (`post_save` receivers): hooks that fire on model events (use sparingly, hard to trace).
- `transaction.atomic()`: transaction control, usable as a decorator or a `with` block.
- `forms.ModelForm`, template tags (`{% for %}`, `{{ value }}`), `{% csrf_token %}`.
- `management/commands/*.py`: custom `manage.py` commands.
- `celery` tasks: background jobs (`@shared_task`).
- `request.user`, `request.GET`, `request.POST`, `request.session`: attributes added by middleware.

## Exercises (Part 12)

1. Build `blog` with `Author` and `Book`, register them in admin, add data through `/admin/`.
2. In `python manage.py shell`, run queries from the ORM section. Print `str(qs.query)` to see the SQL, and use `connection.queries` to count queries with and without `select_related`.
3. Add DRF: a `BookViewSet`, and test it with `curl` or the browsable API.
4. Add a `Review` model with a ForeignKey to `Book`, make a migration, and display average rating using `annotate(Avg("reviews__rating"))`.

---

## FastAPI vs Django: choosing and translating

| | FastAPI | Django (+ DRF) |
|---|---|---|
| Philosophy | Minimal, compose your own stack | Batteries included |
| Strengths | Type-driven validation, auto OpenAPI docs, async-first, great for APIs/microservices | ORM, migrations, admin, auth, mature ecosystem, great for full products |
| ORM | None built in (SQLAlchemy / SQLModel / Tortoise) | Built in, excellent |
| Migrations | Alembic | Built in |
| Validation | Pydantic from your type hints | DRF serializers / Django forms |
| Dependency injection | `Depends` (first-class) | Not really (middleware, mixins, imports) |
| Async | Native | Supported, but the ORM is mostly synchronous |
| Project structure | You decide | Strong conventions (apps, `settings.py`, `manage.py`) |
| Typical use | APIs, ML model serving, microservices | CMS, SaaS back ends, anything wanting an admin |

**Concept mapping:**

| Idea | FastAPI | Django / DRF |
|---|---|---|
| Route definition | `@app.get("/x")` | `path("x/", view)` in `urls.py` |
| Request body validation | Pydantic `BaseModel` | `Serializer` |
| Auth / shared logic | `Depends(...)` | Middleware, decorators, mixins, permission classes |
| DB models | SQLAlchemy `Base` classes | `models.Model` |
| Schema migrations | Alembic | `makemigrations` / `migrate` |
| Config | `pydantic-settings` | `settings.py` |
| Run server | `uvicorn app.main:app` | `python manage.py runserver` / `gunicorn mysite.wsgi` |

---

# Part 13: Pitfalls for JS and C++ Developers

1. **Mutable default arguments:** `def f(x, acc=[])` shares one list across calls. Use `None`.
2. **`is` vs `==`:** use `==` for values, `is` only for `None`/`True`/`False`.
3. **`list.sort()` returns `None`:** `x = nums.sort()` makes `x` `None`. Use `sorted(nums)`.
4. **Modifying a list while iterating over it** skips items. Iterate over a copy or build a new list with a comprehension.
5. **Late-binding closures in loops** (Part 4). Bind with default arguments.
6. **Shadowing builtins:** naming variables `list`, `dict`, `id`, `type`, `input`, `str` breaks later code that uses the builtin.
7. **Truthiness surprises:** `0`, `""`, `[]` are falsy. `if x:` fails to distinguish `0` from `None`. Use `if x is None`.
8. **Integer division and modulo signs** differ from C++ (Part 0).
9. **Indentation errors / mixed tabs and spaces:** configure your editor to use 4 spaces.
10. **Blocking inside `async def`** (Part 9).
11. **Naive datetimes:** always use timezone-aware UTC.
12. **Forgetting `self`** in method definitions: `TypeError: takes 1 positional argument but 2 were given`.
13. **Import side effects and circular imports** (Part 6).
14. **Catching too broadly:** `except Exception: pass` hides bugs.
15. **String concatenation in loops:** build a list and `"".join(parts)`.
16. **Global mutable state in web servers:** with multiple workers, each process has its own copy. Use a database or Redis for shared state.
17. **Dict key errors:** `d[k]` raises `KeyError`, `d.get(k)` returns `None`.
18. **Django lazy QuerySets and N+1 queries:** use `select_related` / `prefetch_related`.
19. **Pydantic v1 vs v2 differences:** older tutorials use `.dict()`, `class Config`, `orm_mode`. Modern code uses `.model_dump()`, `model_config`, `from_attributes`. When copying code, check which version it targets.

---

# Part 14: Roadmap and Practice Projects

## Suggested 6-week plan (about 1-2 hours a day)

| Week | Focus | Deliverable |
|---|---|---|
| 1 | Parts 0-3: syntax, data structures, comprehensions | 20 small scripts (CSV cleaner, word counter, JSON transformer) |
| 2 | Parts 4-7: functions, decorators, generators, OOP, modules, exceptions | A CLI tool (todo manager) as a proper package with tests |
| 3 | Parts 8-10: type hints, Pydantic, async, pytest, logging | An async script that fetches many URLs concurrently with `httpx`, typed and tested |
| 4 | Part 11: FastAPI | Todo/notes REST API with SQLite (SQLAlchemy), validation, tests, pagination |
| 5 | Part 12: Django | Blog or bookstore with admin, relationships, templates |
| 6 | DRF + auth + deployment basics | Add a JSON API with token/JWT auth, Dockerize, deploy |

## Project ladder

1. **URL shortener** (FastAPI): path/query params, DB, redirects, tests.
2. **Notes API with auth** (FastAPI): users, hashing passwords, JWT access tokens, `Depends` for the current user. Then read the OAuth 2.0, Refresh Token, and OIDC guides and swap in real flows.
3. **Bookstore** (Django + DRF): models with relations, admin, filtering, pagination, permissions.
4. **Background jobs:** add Celery (or FastAPI `BackgroundTasks`) to send emails or process uploads.
5. **Event-driven service:** publish events using the Outbox pattern from the earlier guides, with a worker consuming them.

## How to get fluent at *reading* code

1. Run a real open-source FastAPI or Django project locally and set breakpoints (`breakpoint()` drops you into the `pdb` debugger).
2. Use the REPL / `python manage.py shell` constantly. Print `type(x)`, `dir(x)`, `help(x)`, `x.__dict__`.
3. When you see unfamiliar syntax, classify it: **decorator?** (Part 4) **dunder method?** (Part 5) **type hint doing runtime work?** (Part 8) **metaclass/declarative class body?** (Parts 5 and 12) **generator/`yield`?** (Part 4).
4. Read stack traces from the **bottom up**: the last line is the error, the lines above show how you got there.
5. Read the framework docs' tutorial end to end once (FastAPI's tutorial and Django's official "polls" tutorial are both excellent).

## Quick "what is this syntax?" lookup

| You see | It means |
|---|---|
| `@something` above a function | Decorator: `f = something(f)` (Part 4) |
| `def f(*args, **kwargs)` | Accept and forward any arguments |
| `x: int = 5` or `-> str` | Type hint, read at runtime by Pydantic / FastAPI / dataclasses |
| `yield` in a function | Generator, or setup/teardown in a dependency or context manager |
| `with something as x:` | Context manager: setup + guaranteed cleanup |
| `async def` / `await` | Coroutine and cooperative concurrency (Part 9) |
| `class Meta:` inside a class | Django/DRF options container (convention) |
| `__init__.py` | Marks a package, runs at import |
| `from . import x` | Relative import from the current package |
| `__name__ == "__main__"` | Run-as-script guard |
| `self.x`, `cls.x` | Instance / class attribute (`cls` in `@classmethod`) |
| `[f(x) for x in xs if c]` | Comprehension |
| `obj.field__lookup=...` (in `filter`) | Django ORM lookup across fields/relations |
| `Depends(fn)` | FastAPI injects the result of `fn` |
| `Q(...) \| Q(...)` | Django OR condition (`__or__` overloaded) |
| `_name` / `__name` | "Private by convention" / name-mangled attribute |
| `_` as a variable | Throwaway / "ignored" value |
| `...` (Ellipsis) | Placeholder body or "required" marker in some APIs |

---

## Where to go next

Good follow-up deep dives from here:

1. **FastAPI deep dive:** routers, auth, SQLAlchemy 2.x + Alembic, async DB access, testing, Docker, deployment.
2. **Django deep dive:** ORM internals, DRF permissions/filters, signals, caching, Celery, deployment.
3. **Python internals that make you faster:** the data model, descriptors, metaclasses, how the import system and the GIL actually work.
4. **Production concerns:** logging/observability, config management, background workers, and event-driven patterns (Outbox, CDC, Saga) from the earlier guides implemented in Python.
