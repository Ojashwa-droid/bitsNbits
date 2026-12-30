import taxonomyJson from './gate-cs-2027-taxonomy.json';
import type { SubjectInfo } from '../types';

export interface GateTopic {
  topic: string;
  subtopics: string[];
}

export interface GateSubject {
  subject: string;
  topics: GateTopic[];
}

export interface GateTaxonomy {
  exam: string;
  subjects: GateSubject[];
}

export const GATE_CS_TAXONOMY = taxonomyJson as GateTaxonomy;

/** Legacy codes are retained only to migrate saved records and old links. */
export const SUBJECT_TAXONOMY_MAP = [
  { code: 'ENGMATH', taxonomyName: 'Engineering Mathematics', shortName: 'Math', description: 'Discrete mathematics, linear algebra, calculus, and probability.' },
  { code: 'DL', taxonomyName: 'Digital Logic', shortName: 'DL', description: 'Boolean algebra, combinational circuits, and sequential logic.' },
  { code: 'COA', taxonomyName: 'Computer Organization and Architecture', shortName: 'COA', description: 'Instruction sets, processors, memory, and computer arithmetic.' },
  { code: 'PDS', taxonomyName: 'Programming and Data Structures', shortName: 'PDS', description: 'Programming fundamentals, data structures, and complexity.' },
  { code: 'Algorithms', taxonomyName: 'Algorithms', shortName: 'Algorithms', description: 'Asymptotics, greedy methods, dynamic programming, and graphs.' },
  { code: 'TOC', taxonomyName: 'Theory of Computation', shortName: 'TOC', description: 'Automata, formal languages, computability, and complexity.' },
  { code: 'COMPILER', taxonomyName: 'Compiler Design', shortName: 'Compiler', description: 'Lexical analysis, parsing, translation, and optimization.' },
  { code: 'OS', taxonomyName: 'Operating System', shortName: 'OS', description: 'Processes, scheduling, synchronization, and memory management.' },
  { code: 'DBMS', taxonomyName: 'Databases', shortName: 'DBMS', description: 'Relational models, SQL, normalization, transactions, and indexing.' },
  { code: 'CN', taxonomyName: 'Computer Networks', shortName: 'CN', description: 'Network layers, routing, transport protocols, and applications.' },
] as const;

export const SUBJECT_CATALOG: SubjectInfo[] = SUBJECT_TAXONOMY_MAP.map((mapping) => {
  const taxonomyName = GATE_CS_TAXONOMY.subjects.find((item) => item.subject === mapping.taxonomyName)?.subject ?? mapping.taxonomyName;
  return { code: taxonomyName, name: taxonomyName, shortName: taxonomyName, description: mapping.description };
});

export const TAXONOMY_BY_CODE = new Map<string, GateSubject>(
  SUBJECT_TAXONOMY_MAP.map((mapping) => [
    mapping.taxonomyName,
    GATE_CS_TAXONOMY.subjects.find((item) => item.subject === mapping.taxonomyName)!,
  ]),
);

export function normalizeSubjectName(subject: string): string {
  return SUBJECT_TAXONOMY_MAP.find((entry) => entry.code === subject || entry.taxonomyName === subject)?.taxonomyName ?? subject;
}

export function legacySubjectCode(subject: string): string {
  return SUBJECT_TAXONOMY_MAP.find((entry) => entry.taxonomyName === subject)?.code ?? subject;
}

const LEGACY_TOPICS: Record<string, Record<string, string>> = {
  Databases: { Normalization: 'Design', Indexing: 'Storage', 'Relational Algebra': 'Relational Model', SQL: 'Relational Model' },
  'Operating System': { 'CPU Scheduling': 'Deadlock and Scheduling', Deadlocks: 'Deadlock and Scheduling', 'Virtual Memory': 'Memory and Files' },
  'Computer Networks': { 'IPv4 Subnetting': 'Network Layer', 'TCP & Congestion': 'Transport Layer' },
  Algorithms: { Asymptotics: 'Complexity', 'Dynamic Programming': 'Design Techniques' },
};

export function normalizeTopicName(subject: string, topic: string): string {
  const taxonomy = TAXONOMY_BY_CODE.get(normalizeSubjectName(subject));
  if (!taxonomy) return topic;
  return taxonomy.topics.find((entry) => entry.topic === topic || entry.subtopics.includes(topic))?.topic
    ?? LEGACY_TOPICS[taxonomy.subject]?.[topic] ?? topic;
}

