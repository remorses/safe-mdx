// Pre-processing utilities for rendering plain markdown (not MDX) that contains raw HTML.
// Import from 'safe-mdx/markdown' to keep linkedom out of the main bundle.
export { htmlToMdx, parseHtmlToMdxAst } from './html/html-to-mdx-ast.ts'
export { normalizeMdxJsx } from './html/normalize-mdx-jsx.ts'
export type { HtmlToMdxOptions } from './html/html-to-mdx-ast.ts'
