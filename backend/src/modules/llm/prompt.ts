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
