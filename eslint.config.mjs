import { defineConfig, globalIgnores } from "eslint/config";
import vitals from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

export default defineConfig([
  ...vitals,
  ...ts,
  globalIgnores([".next/**", ".open-next/**", "node_modules/**", "themes/**", "next-env.d.ts", "src/db/migrations.generated.ts", "worker.ts"]),
  {
    linterOptions: { reportUnusedDisableDirectives: "off" },
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/no-unused-expressions": ["warn", { allowShortCircuit: true, allowTernary: true }],
      // Images are resized on upload and served from R2 (next/image optimisation isn't available on Workers).
      "@next/next/no-img-element": "off",
      // No browser-drawn popups: use Select, DateField, ColorSwatch, SuggestInput and useConfirm.
      "no-restricted-syntax": ["error",
        { selector: "JSXOpeningElement[name.name=/^(select|datalist)$/]", message: "Use <Select> from @/components/ui/select (or SuggestInput)." },
        { selector: "JSXOpeningElement[name.name='input'] > JSXAttribute[name.name='type'][value.value=/^(date|time|datetime-local|month|week|color)$/]", message: "Use DateField or ColorSwatch." },
        { selector: "CallExpression[callee.object.name='window'][callee.property.name=/^(alert|confirm|prompt)$/]", message: "Use useConfirm from @/components/confirm or a toast." },
      ],
      "no-restricted-globals": ["error", "alert", "confirm", "prompt"],
      // CSV/print routes are downloads, not pages.
      "@next/next/no-html-link-for-pages": "off",
      // React-compiler advisory rules: informational, the patterns flagged here are intentional (hydration-safe reads, timestamps).
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
]);
