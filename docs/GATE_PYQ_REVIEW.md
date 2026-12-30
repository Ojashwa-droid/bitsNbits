# GATE PYQ verification review

## Source inventory

| Paper | Key | Identification |
|---|---|---|
| 2022 CS | 2022-key.pdf | Paper says GATE 2022; key has CS rows but no explicit year in its extracted header |
| 2024-set1-paper.pdf | 2024-set1-key.pdf | Paper and key identify CS1; year appears on paper branding. Key header does not independently establish year. |
| 2024-set2-paper.pdf | 2024-set2-key.pdf | Paper and key identify CS2; year appears on paper branding. Key header does not independently establish year. |
| 2025-set1-paper.pdf | 2025-set1-key.pdf | Paper and key identify CS1; year appears on paper branding. Key header does not independently establish year. |
| 2025-set2-paper.pdf | 2025-set2-key.pdf | Paper and key identify CS2; year appears on paper branding. Key header does not independently establish year. |
| 2026-set1-paper.pdf | 2026-set1-key.pdf | Paper and key identify CS1; year appears on paper branding. Key header does not independently establish year. |
| 2026-set2-paper.pdf | 2026-set2-key.pdf | Paper and key identify CS2; year appears on paper branding. Key header does not independently establish year. |

The selection file is bitsNbits-demo-pyq-selection-100.json. All files live under the ignored gate-source directory. The app imports only the bundled data in src/.

## Scope and findings

- Located all 101 references by year, set and question number. Compared the paper page images with the manifest subject, topic, subtopic, concept and editorial explanation. Compared type, marks and answers with the supplied key rows.
- Imported 101 verified questions, including the separately requested 2026 Set 1 Q37. All 100 manifest selections are included.
- 2026 Set 1 Q44, TCP slow-start growth, key B, is included with the note “Assumes the initial congestion window is 1 segment.” The stem does not specify it.
- 2026 Set 1 Q37, Digital Logic / Circuits / Sequential circuits, is included with a text state table and overbar notation. The key is B, 2 marks.
- No type, marks or answer-letter disagreements were found in the 100 supplied key rows. The key headers identify the paper sets but do not independently establish the year. Year pairing follows the supplied filenames and paper branding. The files’ provenance was not independently authenticated.
- Concept labels and explanations are editorial. The review checked their relevance to the located questions, not an official explanation. Taxonomy coverage is by selected question, not every syllabus topic.
- PDF text extraction loses formatting in matrices, code columns, floating-point fields and overbars. These were checked against page images. In 2024 Set 2 Q11 the printed frequency is 4 MHz. Section-range headings were excluded when locating question numbers.
- Historical synthetic IDs remain available for saved results. New selections use the verified bank and locally generated upload items. Legacy subject names are normalized on read.

## Counts by subject

| Subject | Selected | Imported | Excluded |
|---|---:|---:|---:|
| Engineering Mathematics | 10 | 10 | 0 |
| Digital Logic | 11 | 11 | 0 |
| Computer Organization and Architecture | 10 | 10 | 0 |
| Programming and Data Structures | 10 | 10 | 0 |
| Algorithms | 10 | 10 | 0 |
| Theory of Computation | 10 | 10 | 0 |
| Compiler Design | 10 | 10 | 0 |
| Operating System | 10 | 10 | 0 |
| Databases | 10 | 10 | 0 |
| Computer Networks | 10 | 10 | 0 |

## Counts by topic

| Subject | Topic | Selected | Imported |
|---|---|---:|---:|
| Algorithms | Complexity | 2 | 2 |
| Algorithms | Design Techniques | 2 | 2 |
| Algorithms | Graph Algorithms | 4 | 4 |
| Algorithms | Searching, Sorting and Hashing | 2 | 2 |
| Compiler Design | Front End | 7 | 7 |
| Compiler Design | Optimisation | 1 | 1 |
| Compiler Design | Runtime and Code Generation | 2 | 2 |
| Computer Networks | Application Layer | 2 | 2 |
| Computer Networks | Data Link Layer | 2 | 2 |
| Computer Networks | Fundamentals | 1 | 1 |
| Computer Networks | Network Layer | 4 | 4 |
| Computer Networks | Transport Layer | 1 | 1 |
| Computer Organization and Architecture | I/O Interface | 3 | 3 |
| Computer Organization and Architecture | Instructions and Processor Design | 4 | 4 |
| Computer Organization and Architecture | Memory | 2 | 2 |
| Computer Organization and Architecture | Pipelining | 1 | 1 |
| Databases | Design | 1 | 1 |
| Databases | ER Model | 1 | 1 |
| Databases | Relational Model | 2 | 2 |
| Databases | Storage | 2 | 2 |
| Databases | Transactions | 4 | 4 |
| Digital Logic | Boolean Algebra and Minimization | 5 | 5 |
| Digital Logic | Circuits | 1 | 1 |
| Digital Logic | Number Systems | 5 | 5 |
| Engineering Mathematics | Calculus | 2 | 2 |
| Engineering Mathematics | Discrete Mathematics | 4 | 4 |
| Engineering Mathematics | Linear Algebra | 2 | 2 |
| Engineering Mathematics | Probability and Statistics | 2 | 2 |
| Operating System | Deadlock and Scheduling | 2 | 2 |
| Operating System | Memory and Files | 3 | 3 |
| Operating System | Processes and Concurrency | 5 | 5 |
| Programming and Data Structures | Data Structures | 5 | 5 |
| Programming and Data Structures | Programming | 5 | 5 |
| Theory of Computation | Context-Free Languages | 4 | 4 |
| Theory of Computation | Regular Languages | 3 | 3 |
| Theory of Computation | Turing Machines | 3 | 3 |

## Reference audit

PDF pages are one-based. Answers, type and marks are from the supplied key. Imported means the question was checked against the paper image.

| Reference | Subject / topic / subtopic | Concept | Type / marks / key | PDF page | Status |
|---|---|---|---|---:|---|
| 2022 CS Q13 | Compiler Design / Front End / Parsing | LR and LALR parsing | MCQ / 1 / D | 12 | Imported |
| 2022 CS Q21 | Programming and Data Structures / Programming / Programming in C | Pointers and array indexing | MCQ / 1 / D | 17 | Imported |
| 2022 CS Q23 | Theory of Computation / Turing Machines / Undecidability | Recognisability and decidability | MSQ / 1 / B,C,D | 19 | Imported |
| 2022 CS Q27 | Engineering Mathematics / Discrete Mathematics / Monoids and groups | Group commutativity | MSQ / 1 / A,B,C | 21 | Imported |
| 2022 CS Q46 | Theory of Computation / Turing Machines / Undecidability | Undecidable language properties | MSQ / 2 / A,B,C | 31 | Imported |
| 2024 Set 1 Q11 | Engineering Mathematics / Calculus / Continuity and differentiability | Differentiability of a maximum | MCQ / 1 / D | 8 | Imported |
| 2024 Set 2 Q11 | Computer Organization and Architecture / I/O Interface / DMA | Cycle-stealing throughput | MCQ / 1 / C | 9 | Imported |
| 2024 Set 1 Q12 | Engineering Mathematics / Linear Algebra / Eigenvalues and eigenvectors | Product of eigenvalues | MCQ / 1 / B | 8 | Imported |
| 2024 Set 2 Q12 | Engineering Mathematics / Discrete Mathematics / Propositional and first-order logic | Implication | MCQ / 1 / A | 9 | Imported |
| 2024 Set 1 Q13 | Digital Logic / Number Systems / Fixed-point arithmetic | Signed overflow | MCQ / 1 / B | 9 | Imported |
| 2024 Set 2 Q14 | Digital Logic / Number Systems / Floating-point arithmetic | IEEE 754 ordering | MCQ / 1 / B | 11 | Imported |
| 2024 Set 1 Q15 | Computer Organization and Architecture / I/O Interface / DMA | DMA versus programmed I/O | MCQ / 1 / C | 10 | Imported |
| 2024 Set 1 Q16 | Computer Networks / Application Layer / HTTP | Web request sequence | MCQ / 1 / C | 11 | Imported |
| 2024 Set 1 Q17 | Algorithms / Complexity / Worst-case time complexity | Sortedness check | MCQ / 1 / A | 11 | Imported |
| 2024 Set 1 Q18 | Programming and Data Structures / Programming / Programming in C | Integer division and loops | MCQ / 1 / C | 12 | Imported |
| 2024 Set 1 Q19 | Programming and Data Structures / Programming / Recursion | Recursive output order | MCQ / 1 / C | 13 | Imported |
| 2024 Set 2 Q19 | Databases / Transactions / Transactions | ACID property | MCQ / 1 / A | 14 | Imported |
| 2024 Set 2 Q20 | Databases / ER Model / ER model | Weak entities | MCQ / 1 / A | 14 | Imported |
| 2024 Set 2 Q21 | Compiler Design / Front End / Lexical analysis | Compiler phases | MCQ / 1 / B | 15 | Imported |
| 2024 Set 1 Q22 | Databases / Design / Normal forms | First normal form | MSQ / 1 / A;C | 15 | Imported |
| 2024 Set 1 Q23 | Theory of Computation / Regular Languages / Finite automata | Closure under complement | MSQ / 1 / C;D | 16 | Imported |
| 2024 Set 2 Q23 | Computer Networks / Data Link Layer / Ethernet | IP and MAC addressing | MSQ / 1 / B | 17 | Imported |
| 2024 Set 1 Q24 | Operating System / Processes and Concurrency / Threads | Thread isolation | MSQ / 1 / D | 16 | Imported |
| 2024 Set 2 Q24 | Operating System / Memory and Files / Memory management | MMU responsibilities | MSQ / 1 / B;C;D | 17 | Imported |
| 2024 Set 1 Q25 | Operating System / Processes and Concurrency / Processes | Process states | MSQ / 1 / B;C | 17 | Imported |
| 2024 Set 2 Q25 | Operating System / Processes and Concurrency / System calls | Blocking and context switches | MSQ / 1 / A;B | 18 | Imported |
| 2024 Set 1 Q26 | Compiler Design / Front End / Parsing | Bottom-up parsers | MSQ / 1 / A;D | 17 | Imported |
| 2024 Set 2 Q26 | Databases / Storage / File organization | Full scans | MSQ / 1 / A;B | 18 | Imported |
| 2024 Set 1 Q27 | Engineering Mathematics / Probability and Statistics / Conditional probability and Bayes theorem | Probability identities | MSQ / 1 / B;C | 18 | Imported |
| 2024 Set 2 Q27 | Databases / Transactions / Concurrency control | Two-phase locking | MSQ / 1 / A;C;D | 19 | Imported |
| 2024 Set 2 Q28 | Computer Networks / Network Layer / IPv4 fragmentation | IPv4 fragmentation and reassembly | MSQ / 1 / B;C | 19 | Imported |
| 2024 Set 2 Q29 | Compiler Design / Front End / Syntax-directed translation | Attribute evaluation | MSQ / 1 / B;D | 20 | Imported |
| 2024 Set 2 Q31 | Computer Organization and Architecture / Pipelining / Pipeline hazards | Register dependencies | MSQ / 1 / A | 21 | Imported |
| 2024 Set 1 Q31 | Computer Networks / Network Layer / Network address translation | Outbound NAT | MSQ / 1 / A;C | 20 | Imported |
| 2024 Set 2 Q33 | Programming and Data Structures / Programming / Programming in C | Null-terminated strings | MSQ / 1 / A;B;D | 22 | Imported |
| 2024 Set 2 Q38 | Computer Networks / Network Layer / CIDR notation | CIDR block size | MCQ / 2 / A | 25 | Imported |
| 2024 Set 2 Q39 | Programming and Data Structures / Data Structures / Binary search trees | BST traversal | MCQ / 2 / A | 26 | Imported |
| 2024 Set 1 Q40 | Operating System / Processes and Concurrency / Concurrency and synchronization | Atomic interleavings | MCQ / 2 / A | 26 | Imported |
| 2024 Set 1 Q42 | Algorithms / Design Techniques / Divide and conquer | Square-root recurrence | MCQ / 2 / A | 27 | Imported |
| 2024 Set 1 Q43 | Programming and Data Structures / Data Structures / Binary heaps | Maximum in a min-heap | MCQ / 2 / A | 27 | Imported |
| 2024 Set 1 Q45 | Algorithms / Graph Algorithms / Graph traversals | Shared BFS and DFS tree | MSQ / 2 / C | 28 | Imported |
| 2024 Set 1 Q46 | Databases / Transactions / Concurrency control | Conflict equivalence | MSQ / 2 / B;C;D | 29 | Imported |
| 2024 Set 1 Q47 | Digital Logic / Boolean Algebra and Minimization / Algebraic technique | Majority function | MSQ / 2 / A;B | 29 | Imported |
| 2024 Set 2 Q49 | Digital Logic / Number Systems / Number representation | Radix conversion | MSQ / 2 / A;B;D | 34 | Imported |
| 2024 Set 1 Q51 | Engineering Mathematics / Discrete Mathematics / Graphs: connectivity, matching, colouring | Chromatic number | MSQ / 2 / B;C | 32 | Imported |
| 2024 Set 1 Q53 | Computer Organization and Architecture / Memory / Cache mapping | Write-back and write-through | MSQ / 2 / B;C | 33 | Imported |
| 2025 Set 1 Q12 | Compiler Design / Front End / Lexical analysis | Symbol table | MCQ / 1 / C | 12 | Imported |
| 2025 Set 1 Q13 | Compiler Design / Optimisation / Liveness analysis | Register allocation | MCQ / 1 / B | 13 | Imported |
| 2025 Set 1 Q14 | Operating System / Memory and Files / Virtual memory | Virtual pages | MCQ / 1 / A | 14 | Imported |
| 2025 Set 1 Q16 | Computer Networks / Fundamentals / Principles of layering | Layer responsibilities | MCQ / 1 / B | 16 | Imported |
| 2025 Set 2 Q17 | Computer Networks / Network Layer / Distance vector routing | Routing algorithms | MCQ / 1 / A | 15 | Imported |
| 2025 Set 1 Q18 | Algorithms / Graph Algorithms / Minimum spanning trees | MST versus shortest paths | MCQ / 1 / B | 18 | Imported |
| 2025 Set 2 Q20 | Algorithms / Searching, Sorting and Hashing / Searching | Comparison lower bound | MCQ / 1 / A | 18 | Imported |
| 2025 Set 2 Q21 | Compiler Design / Runtime and Code Generation / Intermediate code generation | Backpatching | MCQ / 1 / C | 18 | Imported |
| 2025 Set 1 Q24 | Digital Logic / Boolean Algebra and Minimization / Algebraic technique | Majority identities | MSQ / 1 / B;D | 24 | Imported |
| 2025 Set 2 Q24 | Theory of Computation / Context-Free Languages / Push-down automata | Deterministic pushdown automata | MCQ / 1 / A | 20 | Imported |
| 2025 Set 1 Q25 | Digital Logic / Number Systems / Number representation | Sign extension | MSQ / 1 / B;D | 25 | Imported |
| 2025 Set 2 Q25 | Theory of Computation / Context-Free Languages / Context-free grammars | CFG emptiness | MCQ / 1 / D | 21 | Imported |
| 2025 Set 2 Q28 | Computer Organization and Architecture / Instructions and Processor Design / Instruction set | ISA versus implementation | MSQ / 1 / D | 22 | Imported |
| 2025 Set 1 Q28 | Theory of Computation / Regular Languages / Finite automata | NFA to DFA state bound | MSQ / 1 / D | 28 | Imported |
| 2025 Set 2 Q29 | Algorithms / Graph Algorithms / Graph traversals | BFS and DFS properties | MSQ / 1 / B;C;D | 23 | Imported |
| 2025 Set 2 Q30 | Theory of Computation / Context-Free Languages / Context-free grammars | Closure properties | MSQ / 1 / B;C | 24 | Imported |
| 2025 Set 1 Q37 | Computer Organization and Architecture / Instructions and Processor Design / Instruction set | Instruction encoding | MCQ / 2 / B | 37 | Imported |
| 2025 Set 2 Q41 | Algorithms / Searching, Sorting and Hashing / Searching | Bitonic search | MCQ / 2 / D | 31 | Imported |
| 2025 Set 2 Q42 | Engineering Mathematics / Discrete Mathematics / Partial orders and lattices | Pointwise order | MSQ / 2 / B;C | 31 | Imported |
| 2025 Set 1 Q42 | Digital Logic / Boolean Algebra and Minimization / Karnaugh map | Minterm grouping | MCQ / 2 / A | 42 | Imported |
| 2025 Set 2 Q45 | Programming and Data Structures / Data Structures / Stacks | Constant-time minimum stack | MSQ / 2 / A | 34 | Imported |
| 2025 Set 1 Q46 | Compiler Design / Front End / Parsing | FIRST and FOLLOW | MSQ / 2 / A;D | 46 | Imported |
| 2025 Set 2 Q54 | Databases / Relational Model / SQL | SQL joins and subqueries | MSQ / 2 / A;C;D | 42 | Imported |
| 2026 Set 2 Q13 | Theory of Computation / Turing Machines / Turing machines | Decider definition | MCQ / 1 / D | 12 | Imported |
| 2026 Set 2 Q14 | Engineering Mathematics / Probability and Statistics / Uniform, normal and exponential distributions | Recognising a normal distribution | MCQ / 1 / B | 12 | Imported |
| 2026 Set 1 Q14 | Computer Organization and Architecture / Instructions and Processor Design / Addressing modes | Addressing modes | MCQ / 1 / B | 11 | Imported |
| 2026 Set 1 Q15 | Computer Organization and Architecture / Instructions and Processor Design / Instruction set | Load-store architecture | MCQ / 1 / D | 12 | Imported |
| 2026 Set 2 Q16 | Digital Logic / Boolean Algebra and Minimization / Algebraic technique | Complement laws | MCQ / 1 / B | 14 | Imported |
| 2026 Set 2 Q17 | Compiler Design / Runtime and Code Generation / Runtime environments | Runtime memory regions | MCQ / 1 / C | 14 | Imported |
| 2026 Set 2 Q18 | Computer Organization and Architecture / I/O Interface / Interrupts | Interrupt handling | MCQ / 1 / C | 15 | Imported |
| 2026 Set 2 Q19 | Programming and Data Structures / Programming / Programming in C | Scope and redeclaration | MCQ / 1 / A | 16 | Imported |
| 2026 Set 1 Q19 | Computer Networks / Application Layer / HTTP | HTTP persistent connections | MSQ / 1 / A;C;D | 15 | Imported |
| 2026 Set 1 Q20 | Engineering Mathematics / Linear Algebra / Systems of linear equations | Null space and singularity | MSQ / 1 / B;D | 16 | Imported |
| 2026 Set 2 Q20 | Databases / Transactions / Concurrency control | Conflicting operations | MCQ / 1 / A | 17 | Imported |
| 2026 Set 1 Q22 | Digital Logic / Number Systems / Fixed-point arithmetic | Sign-magnitude overflow | MSQ / 1 / B;C | 17 | Imported |
| 2026 Set 2 Q23 | Operating System / Deadlock and Scheduling / CPU scheduling | Scheduling preemption | MCQ / 1 / B | 18 | Imported |
| 2026 Set 2 Q25 | Algorithms / Complexity / Worst-case time complexity | Linear recurrences | MSQ / 1 / A;B | 20 | Imported |
| 2026 Set 2 Q27 | Engineering Mathematics / Calculus / Integration | Symmetric integration | MSQ / 1 / A;C | 21 | Imported |
| 2026 Set 1 Q27 | Compiler Design / Front End / Lexical analysis | Lexical versus semantic errors | MSQ / 1 / C | 21 | Imported |
| 2026 Set 2 Q29 | Theory of Computation / Context-Free Languages / Context-free grammars | Grammar ambiguity | MSQ / 1 / B;C | 22 | Imported |
| 2026 Set 1 Q29 | Operating System / Deadlock and Scheduling / Deadlock | Avoidance versus prevention | MSQ / 1 / A;C | 22 | Imported |
| 2026 Set 2 Q37 | Algorithms / Graph Algorithms / Shortest paths | DAG shortest paths | MCQ / 2 / A | 25 | Imported |
| 2026 Set 1 Q37 | Digital Logic / Circuits / Sequential circuits | Saturating counter | MCQ / 2 / B | 26 | Imported |
| 2026 Set 1 Q38 | Computer Organization and Architecture / Memory / Cache mapping | Associativity and tag bits | MCQ / 2 / A | 27 | Imported |
| 2026 Set 1 Q39 | Programming and Data Structures / Data Structures / Linked lists | Recursive list length | MCQ / 2 / B | 28 | Imported |
| 2026 Set 2 Q39 | Algorithms / Design Techniques / Dynamic programming | DP evaluation order | MCQ / 2 / A | 26 | Imported |
| 2026 Set 2 Q40 | Digital Logic / Boolean Algebra and Minimization / Karnaugh map | Minterm pattern | MCQ / 2 / B | 27 | Imported |
| 2026 Set 1 Q43 | Databases / Relational Model / Tuple calculus | Calculus to algebra | MCQ / 2 / B | 32 | Imported |
| 2026 Set 2 Q43 | Computer Networks / Data Link Layer / Error detection | CRC remainder | MCQ / 2 / D | 30 | Imported |
| 2026 Set 1 Q44 | Computer Networks / Transport Layer / TCP congestion control | Slow-start growth | MCQ / 2 / B | 33 | Imported |
| 2026 Set 2 Q46 | Databases / Storage / Indexing (B and B+ trees) | Dense and sparse indexes | MCQ / 2 / A | 32 | Imported |
| 2026 Set 2 Q50 | Programming and Data Structures / Data Structures / Queues | Stack then queue output | MSQ / 2 / A;B | 36 | Imported |
| 2026 Set 1 Q51 | Theory of Computation / Regular Languages / Finite automata | Intersection and regularity | MSQ / 2 / C | 39 | Imported |
| 2026 Set 2 Q51 | Operating System / Processes and Concurrency / Concurrency and synchronization | Semaphore output ordering | MSQ / 2 / A;B;C | 37 | Imported |
| 2026 Set 1 Q54 | Operating System / Memory and Files / Virtual memory | TLB, pages and cache | MSQ / 2 / B;C | 42 | Imported |

## Circuit candidates for selection

| Reference | Type | Key | Diagram or table needed |
|---|---|---|---|
| 2022 CS Q40 | MCQ | C | Yes, display system diagram |
| 2024 Set 1 Q28 | MSQ | A,C | Yes, gate propagation circuit |
| 2024 Set 2 Q50 | MSQ | C,D | Yes, AND/OR/XOR circuit |
| 2025 Set 2 Q31 | MSQ | A,B,C | Yes, logic circuit |
| 2026 Set 1 Q37 | MCQ | B | Imported with text state table and flip-flop expressions |
| 2025 Set 2 Q43 | MSQ | A,D | Karnaugh map, not a circuit diagram |

Related NAT items were excluded from the requested MCQ/MSQ shortlist: 2024 Set 1 Q64 (4), 2025 Set 1 Q59 (5), Q60 (7–8), 2025 Set 2 Q34 (250), 2026 Set 2 Q59 (6). Only the requested Q37 was imported. Other circuit candidates remain excluded. Boolean-only minimization questions are not included as circuit diagrams.
