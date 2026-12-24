"""Fictional people, courses and study notes for the demonstration database."""

DEMO_PASSWORDS = {"admin": "Admin@123", "instructor": "Teach@123", "student": "Learn@123"}

PEOPLE = [
    ("admin", "Anita Desai", "admin@aptivora.demo"),
    ("instructor", "Neha Sharma", "neha@aptivora.demo"),
    ("instructor", "Rahul Verma", "rahul@aptivora.demo"),
    ("student", "Aarav Mehta", "aarav@aptivora.demo"),
    ("student", "Diya Iyer", "diya@aptivora.demo"),
    ("student", "Kabir Khan", "kabir@aptivora.demo"),
    ("student", "Sneha Reddy", "sneha@aptivora.demo"),
    ("student", "Rohan Das", "rohan@aptivora.demo"),
    ("student", "Fatima Ali", "fatima@aptivora.demo"),
]

# code, title, description, instructor, enrolled students (first names)
COURSES = [
    ("PY101", "Python Programming", "Write clear Python programs with loops, functions and collections.",
     "neha", ["aarav", "diya", "kabir", "sneha", "rohan", "fatima"]),
    ("DB201", "Database Systems", "Design relational databases and question them with SQL.",
     "neha", ["aarav", "kabir", "sneha", "rohan"]),
    ("WEB110", "Web Development", "Build responsive pages and connect them to web APIs.",
     "rahul", ["aarav", "diya", "rohan", "fatima"]),
    ("DS301", "Data Science Foundations", "Starts next term. An instructor still needs to be assigned.",
     None, []),
]

# topic: course, advice for scores below 50%, reading link (title, address), study note
TOPICS = {
    "Python Loops": (
        "PY101",
        "Revise for-loops, while-loops and range(), then practise basic loop exercises.",
        ("Python tutorial: for statements", "https://docs.python.org/3/tutorial/controlflow.html#for-statements"),
        "A loop repeats work.\n\nFOR LOOP\nUse it when you know what to go through.\n"
        "    for name in ['Asha', 'Ravi']:\n        print(name)\n\n"
        "range(5) gives 0, 1, 2, 3, 4. range(2, 8, 2) gives 2, 4, 6.\n\n"
        "WHILE LOOP\nUse it when you repeat until something changes.\n"
        "    count = 3\n    while count > 0:\n        print(count)\n        count -= 1\n\n"
        "BREAK AND CONTINUE\nbreak leaves the loop. continue skips to the next round.\n\n"
        "TRY IT\n1. Print the numbers 1 to 20 that divide by 3.\n2. Add up all numbers in a list.",
    ),
    "Python Functions": (
        "PY101",
        "Revise parameters, return values and default arguments, then write five small functions.",
        ("Python tutorial: defining functions",
         "https://docs.python.org/3/tutorial/controlflow.html#defining-functions"),
        "A function is a named piece of code you can reuse.\n\n"
        "    def area(width, height=1):\n        return width * height\n\n"
        "width and height are parameters. height has a default value.\n"
        "area(3, 2) returns 6. area(3) returns 3.\n\n"
        "RETURN\nreturn sends a value back and ends the function. Without it, the function returns None.\n\n"
        "SCOPE\nA variable created inside a function exists only inside it.\n\n"
        "COMMON MISTAKE\nDo not use a list as a default value. Use None and create the list inside.",
    ),
    "Lists and Dictionaries": (
        "PY101",
        "Revise list slicing, dictionary lookups and copying, then practise counting words in a sentence.",
        ("Python tutorial: data structures", "https://docs.python.org/3/tutorial/datastructures.html"),
        "LIST: an ordered collection.\n    marks = [70, 85, 60]\n    marks[0]      -> 70\n"
        "    marks[1:3]    -> [85, 60]\n    marks.append(90)\n\n"
        "DICTIONARY: values found by key.\n    student = {'name': 'Asha', 'age': 20}\n"
        "    student['name']         -> 'Asha'\n    student.get('city', '-') -> '-'\n\n"
        "COPYING\nb = a does not copy a list. Both names point to the same list. Use a.copy().",
    ),
    "SQL Basics": (
        "DB201",
        "Revise SELECT, WHERE and GROUP BY, then write ten short queries on a sample table.",
        ("PostgreSQL tutorial: querying a table", "https://www.postgresql.org/docs/current/tutorial-select.html"),
        "READ\n    SELECT name, marks FROM students WHERE marks >= 50 ORDER BY marks DESC;\n\n"
        "ADD\n    INSERT INTO students (name, marks) VALUES ('Asha', 82);\n\n"
        "CHANGE\n    UPDATE students SET marks = 85 WHERE id = 1;\n\n"
        "GROUP\n    SELECT course_id, AVG(marks) FROM results GROUP BY course_id;\n\n"
        "WHERE filters rows before grouping. HAVING filters groups after it.\n"
        "Always write WHERE with UPDATE and DELETE, or every row changes.",
    ),
    "SQL Joins": (
        "DB201",
        "Revise INNER JOIN and LEFT JOIN with small tables on paper, then practise finding unmatched rows.",
        ("PostgreSQL tutorial: joins between tables",
         "https://www.postgresql.org/docs/current/tutorial-join.html"),
        "A join combines related rows from two tables.\n\n"
        "INNER JOIN keeps only matches.\n    SELECT s.name, c.title\n    FROM students s\n"
        "    JOIN enrollments e ON e.student_id = s.id\n    JOIN courses c ON c.id = e.course_id;\n\n"
        "LEFT JOIN keeps every row from the left table and fills gaps with NULL.\n\n"
        "FIND STUDENTS WITH NO COURSE\n    SELECT s.name FROM students s\n"
        "    LEFT JOIN enrollments e ON e.student_id = s.id\n    WHERE e.id IS NULL;",
    ),
    "Database Normalization": (
        "DB201",
        "Revise 1NF, 2NF and 3NF with one example each, then split a messy table into clean ones.",
        ("PostgreSQL: constraints", "https://www.postgresql.org/docs/current/ddl-constraints.html"),
        "Normalization stores each fact once.\n\n1NF: one value in each cell.\n"
        "2NF: every column depends on the whole key.\n"
        "3NF: no column depends on another non-key column.\n\n"
        "EXAMPLE\nstudents(id, name, department_id, department_name) breaks 3NF, because "
        "department_name depends on department_id.\nFix: move department_name to a departments table.\n\n"
        "MANY TO MANY\nUse a linking table, such as enrollments(student_id, course_id).",
    ),
    "HTML and CSS": (
        "WEB110",
        "Revise the box model, selectors and flexbox, then rebuild a simple profile card.",
        ("MDN: CSS box model",
         "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Box_model"),
        "HTML gives a page its structure. CSS gives it its look.\n\n"
        "BOX MODEL, from inside to outside: content, padding, border, margin.\n\n"
        "SELECTORS\n    p       every paragraph\n    .card   class=\"card\"\n    #menu   id=\"menu\"\n\n"
        "FLEXBOX\n    .row { display: flex; gap: 16px; }\n\n"
        "RESPONSIVE\n    @media (max-width: 640px) { .row { flex-direction: column; } }",
    ),
    "JavaScript Basics": (
        "WEB110",
        "Revise array methods, const and let, and async/await, then practise with map and filter.",
        ("MDN: JavaScript guide", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"),
        "VARIABLES\nUse const by default and let when the value must change.\n\n"
        "ARRAYS\n    [1, 2, 3].map(n => n * 2)      -> [2, 4, 6]\n    [1, 2, 3].filter(n => n > 1)   -> [2, 3]\n\n"
        "EQUALITY\nUse ===, which checks value and type.\n\n"
        "WAITING FOR DATA\n    async function load() {\n      const reply = await fetch('/api/courses');\n"
        "      return reply.json();\n    }",
    ),
    "HTTP and APIs": (
        "WEB110",
        "Revise HTTP methods and status codes, then call a sample API with Postman.",
        ("MDN: overview of HTTP", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview"),
        "A browser sends a request and a server sends a response.\n\n"
        "METHODS\nGET reads. POST creates. PUT replaces. PATCH changes a part. DELETE removes.\n\n"
        "STATUS CODES\n200 OK, 201 Created, 400 Bad request, 401 Not logged in, 403 Not allowed, "
        "404 Not found, 500 Server error.\n\n"
        "LOGIN TOKENS\nAfter login, the browser sends: Authorization: Bearer <token>",
    ),
}

# title, course, topics, questions per topic, settings, {student: correct answers in each topic}
# "days_ago" is when students sat the test. "release" marks results as released.
ASSESSMENTS = [
    dict(title="Python Fundamentals Test", topics=["Python Loops", "Python Functions", "Lists and Dictionaries"],
         per_topic=3, duration=30, days_ago=21, status="closed", release=True,
         description="Covers the first three units of the course.",
         scores={"aarav": [1, 2, 3], "diya": [3, 3, 3], "kabir": [2, 1, 1],
                 "sneha": [3, 2, 2], "rohan": [0, 1, 1], "fatima": [2, 3, 2]}),
    dict(title="SQL Queries and Joins", topics=["SQL Basics", "SQL Joins"],
         per_topic=4, duration=25, days_ago=14, status="closed", release=True,
         description="Reading data and combining tables.",
         scores={"aarav": [4, 1], "kabir": [2, 1], "sneha": [3, 3], "rohan": [2, 0]}),
    dict(title="Web Basics Practice", topics=["HTML and CSS", "JavaScript Basics", "HTTP and APIs"],
         per_topic=3, duration=20, days_ago=8, status="published", instant=True,
         description="A practice quiz. Your result appears as soon as you submit.",
         scores={"aarav": [3, 2, 3], "diya": [3, 3, 2], "fatima": [2, 1, 2]}),
    dict(title="Functions Checkpoint", topics=["Python Functions"],
         per_topic=5, duration=15, days_ago=3, status="closed",
         description="A short check on functions. Results are waiting to be released.",
         scores={"aarav": [3], "diya": [4], "kabir": [2]}),
    dict(title="Loops Practice Quiz", topics=["Python Loops"],
         per_topic=5, duration=10, status="published", instant=True,
         description="Five quick questions. Your result appears as soon as you submit."),
    dict(title="Normalization Test", topics=["Database Normalization"],
         per_topic=5, duration=15, status="published",
         description="Your instructor will release the results after everyone finishes."),
    dict(title="API Skills Check", topics=["HTTP and APIs"],
         per_topic=5, duration=15, status="draft",
         description="Still being prepared by the instructor."),
]
