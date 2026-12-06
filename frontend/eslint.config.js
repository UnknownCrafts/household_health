import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules", "coverage", "reports", ".stryker-tmp"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // Conflicts with no-non-null-assertion (it rewrites `as T` into `!`).
      "@typescript-eslint/non-nullable-type-assertion-style": "off",
    },
  },
  {
    files: ["*.js", "*.mjs", "*.ts"],
    ignores: ["src/**", "test/**"],
    ...tseslint.configs.disableTypeChecked,
  },
);
