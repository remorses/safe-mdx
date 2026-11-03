# Architecture

mdastic `createProcessor` / `createStreamParser` → plain transforms → `unravel` → mdast → `MdastToJsx` → React

- `src/parse.ts` owns parser defaults, import extraction, and module resolution. `createMdxParser` and `createMdxStreamParser` are thin wrappers over mdastic with safe-mdx's syntax and `unravel`. Streaming caches live in mdastic, not here. No remark or unified dependency; public node types come from mdastic.
- `src/safe-mdx.tsx` interprets estree without eval and renders mdast nodes.
- `src/markdown.ts` exposes HTML conversion separately to keep DOM parsing out of rendering.
- Syntax errors are thrown unchanged from mdastic. Fix parser differences upstream, not here.
- The default parser is `/* @__PURE__ */` and the default syntax is built lazily, so renderer-only bundles drop mdastic and acorn.

Read `CLAUDE.md` for project rules. Run `pnpm build`, `pnpm exec vitest run`, and `lintcn lint`.
