/** A long, stable prefix. In a real app: your docs, rules, or examples. */
export const SYSTEM_PROMPT = [
  "You are a support agent for ShopEasy. Answer in one short sentence.",
  ...Array.from(
    { length: 80 },
    (_, i) =>
      `Policy ${i + 1}: Orders in region ${i + 1} ship within ${(i % 5) + 2} days; ` +
      `returns are accepted for ${(i % 3) * 7 + 14} days with a receipt.`,
  ),
].join("\n");

export const QUESTIONS = [
  "How fast do orders ship in region 3?",
  "What is the return window in region 10?",
  "Do I need a receipt to return an item?",
  "How fast do orders ship in region 42?",
  "What is the return window in region 77?",
  "Which policy covers region 5?",
];

export const SCENARIOS = ["standard", "short", "long", "conversation", "documents"] as const;
export type Scenario = typeof SCENARIOS[number];

const policies = SYSTEM_PROMPT.split("\n").slice(1);
const selected = [3, 5, 10, 42, 77].map(region => policies[region - 1]);
const contexts: Record<Scenario, string> = {
  standard: SYSTEM_PROMPT,
  short: ["Answer briefly.", ...selected].join("\n"),
  long: [SYSTEM_PROMPT, ...Array.from({ length: 400 }, (_, i) =>
    `Warehouse ${i + 81}: Inventory reports are due every ${2 + i % 6} days. Contact team ${i % 20} for exceptions.`
  )].join("\n"),
  conversation: SYSTEM_PROMPT,
  documents: ["Use the following retrieved policy excerpts. Cite the document number.",
    ...selected.map((text, i) => `<document id="${i + 1}">\n${text}\n</document>`),
  ].join("\n"),
};

export function scenarioInput(scenario: Scenario, index: number) {
  // Fixed prior turns keep both strategies comparable even if model answers vary.
  const history: ["user" | "assistant", string][] = [];
  if (scenario === "conversation") {
    const answers = ["5 days.", "21 days.", "Yes.", "4 days.", "28 days."];
    for (let i = 0; i < index; i++) {
      history.push(["user", QUESTIONS[i]], ["assistant", answers[i]]);
    }
  }
  return { system: contexts[scenario], history };
}
