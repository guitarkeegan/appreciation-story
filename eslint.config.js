import js from "@eslint/js";
import tsParser from "@typescript-eslint/parser";
import solid from "eslint-plugin-solid/configs/v2";

export default [
  { ignores: ["dist", "node_modules", ".playwright-mcp"] },
  {
    files: ["**/*.{ts,tsx}"],
    ...js.configs.recommended,
  },
  {
    files: ["**/*.{ts,tsx}"],
    ...solid,
    languageOptions: {
      ...solid.languageOptions,
      parser: tsParser,
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      // These two core rules do not understand types: they flag type names
      // and the parameter names in function types. The typechecker reports
      // undefined names itself.
      "no-undef": "off",
      "no-unused-vars": "off",

      // Nesting and branching limits, at ESLint's default thresholds.
      "max-depth": ["error", 4],
      "max-nested-callbacks": ["error", 10],
      complexity: ["error", 20],
    },
  },
];
