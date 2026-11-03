import {
    createProcessor,
    createStreamParser,
    MdxParseError,
    type Root,
    type Syntax,
    type Transform,
} from 'mdastic'
import { mdx, unravel } from 'mdastic/mdx'
import { gfm } from 'mdastic/gfm'
import { frontmatter } from 'mdastic/frontmatter'

export { MdxParseError }

/* ── Import extraction ──────────────────────────────────────────────── */

export type MdxImportSpecifier = {
    /** Name used in MDX (e.g. `Card`, `MyButton`, `Utils`) */
    local: string
    /** Original export name. `'default'` for default imports, local name for named, `'*'` for namespace */
    imported: string
    type: 'named' | 'default' | 'namespace'
}

export type MdxImport = {
    /** Raw source string as written: `'./card'`, `'/snippets/ui'`, `'some-pkg'` */
    source: string
    specifiers: MdxImportSpecifier[]
}

/**
 * Extract all import declarations from a parsed mdast tree.
 * Unlike `parseEsmImports`, this accepts ANY source (not just HTTPS URLs).
 */
export function extractImports(ast: Root): MdxImport[] {
    const imports: MdxImport[] = []

    for (const node of ast.children) {
        if (node.type !== 'mdxjsEsm') continue
        const estree = node.data?.estree
        if (!estree) continue

        for (const statement of estree.body) {
            if (statement.type !== 'ImportDeclaration') continue
            const source = statement.source?.value
            if (typeof source !== 'string') continue

            const specifiers: MdxImportSpecifier[] = []
            for (const spec of statement.specifiers ?? []) {
                if (spec.type === 'ImportDefaultSpecifier') {
                    specifiers.push({ local: spec.local.name, imported: 'default', type: 'default' })
                } else if (spec.type === 'ImportSpecifier') {
                    const importedName = spec.imported.type === 'Identifier'
                        ? spec.imported.name
                        : String(spec.imported.value)
                    specifiers.push({ local: spec.local.name, imported: importedName, type: 'named' })
                } else if (spec.type === 'ImportNamespaceSpecifier') {
                    specifiers.push({ local: spec.local.name, imported: '*', type: 'namespace' })
                }
            }

            if (specifiers.length > 0) {
                imports.push({ source, specifiers })
            }
        }
    }

    return imports
}

export type MdxParserOptions = {
    /** Syntax to parse. Defaults to MDX, YAML/TOML frontmatter, and GFM. */
    syntax?: readonly Syntax[]
    /** Transforms run in order, then `unravel` unwraps standalone JSX from paragraphs. */
    transforms?: readonly Transform[]
}

// A function, not a constant, so renderer-only bundles drop acorn.
function defaultSyntax(): Syntax[] {
    return [mdx(), frontmatter(['yaml', 'toml']), gfm()]
}

/** mdastic based parser. `parse` throws `MdxParseError` on MDX syntax errors. */
export function createMdxParser({ syntax = defaultSyntax(), transforms = [] }: MdxParserOptions = {}) {
    const processor = createProcessor({ syntax, transforms: [...transforms, unravel] })
    return {
        parse(code: string): Root {
            const tree = processor.parse(code)
            if (tree instanceof MdxParseError) throw tree
            return tree
        },
    }
}

export type MdxParser = ReturnType<typeof createMdxParser>

/**
 * Parser for MDX that grows at the end, like an LLM response. Pass the whole text so far on every
 * call. Closed top-level blocks are not parsed again and keep object identity, so renderers can
 * memoize them. Returns the `MdxParseError` for incomplete MDX instead of throwing; keep the last tree.
 * Transforms must be block-local: each call gets a root with only some top-level blocks.
 */
export function createMdxStreamParser({ syntax = defaultSyntax(), transforms = [] }: MdxParserOptions = {}) {
    return createStreamParser({ syntax, transforms: [...transforms, unravel] })
}

/* ── Module resolution ───────────────────────────────────────────────── */

/** Extensions tried when resolving a bare import against glob keys */
const RESOLVE_EXTENSIONS = [
    '', '.tsx', '.ts', '.jsx', '.js', '.mdx', '.md',
    '/index.tsx', '/index.ts', '/index.jsx', '/index.js',
]

/**
 * Given an import source and a baseUrl, resolve the source to a key
 * that exists in `moduleKeys`. Handles:
 * - Relative imports (`./card`) resolved from `baseUrl`
 * - Absolute imports (`/snippets/card`) normalized to `./snippets/card`
 * - Extension resolution (tries .tsx, .ts, .jsx, .js, .mdx, .md, /index.*)
 */
export function resolveModulePath(
    source: string,
    baseUrl: string,
    moduleKeys: string[],
): string | undefined {
    // Split Vite query/hash suffixes (?raw, ?url, ?inline, etc.) before
    // path normalization and extension probing, then reattach after.
    const suffixIdx = source.search(/[?#]/)
    const querySuffix = suffixIdx >= 0 ? source.slice(suffixIdx) : ''
    const cleanSource = suffixIdx >= 0 ? source.slice(0, suffixIdx) : source

    let normalized: string

    if (cleanSource.startsWith('/')) {
        // Absolute import from project root: /snippets/card → ./snippets/card
        normalized = '.' + cleanSource
    } else if (cleanSource.startsWith('./') || cleanSource.startsWith('../')) {
        // Relative import: resolve from baseUrl
        const joined = joinPaths(baseUrl, cleanSource)
        normalized = joined
    } else {
        // Bare specifier (npm package etc.): not resolvable from a file
        // glob, but callers can register exact entries in the modules map
        // (e.g. modules['egaki/text-to-speech']) — honor exact key matches.
        const exact = cleanSource + querySuffix
        return moduleKeys.includes(exact) ? exact : undefined
    }

    // Try each extension, reattaching query suffix
    for (const ext of RESOLVE_EXTENSIONS) {
        const candidate = normalized + ext + querySuffix
        if (moduleKeys.includes(candidate)) {
            return candidate
        }
    }

    return undefined
}

/** Simple path join that normalizes `./a/b/../c` segments.
 *  Outputs inside-root paths with `./` prefix and outside-root paths with
 *  leading `../` segments, matching Vite glob keys from explicit imports. */
function joinPaths(base: string, relative: string): string {
    // Strip ./ prefix and trailing /
    const baseParts = base.replace(/^\.\//, '').replace(/\/$/, '').split('/').filter(Boolean)
    const relParts = relative.replace(/^\.\//, '').split('/').filter(Boolean)

    for (const part of relParts) {
        if (part === '..') {
            if (baseParts.length > 0 && baseParts[baseParts.length - 1] !== '..') {
                baseParts.pop()
            } else {
                baseParts.push('..')
            }
        } else if (part !== '.') {
            baseParts.push(part)
        }
    }

    const joined = baseParts.join('/')
    return joined.startsWith('../') ? joined : './' + joined
}

export type LazyGlob = Record<string, () => Promise<Record<string, any>>>
export type EagerModules = Record<string, Record<string, any>>

/**
 * Given a lazy Vite glob and a parsed mdast, resolve only the imported
 * modules eagerly. Returns the exact shape `SafeMdxRenderer.modules` expects.
 *
 * Usage:
 * ```ts
 * const lazyGlob = import.meta.glob('./snippets/*.tsx')
 * const mdast = mdxParse(mdxString)
 * const modules = await resolveModules({ glob: lazyGlob, mdast, baseUrl: './pages/' })
 * <SafeMdxRenderer modules={modules} baseUrl="./pages/" ... />
 * ```
 */
export async function resolveModules({
    glob,
    mdast,
    baseUrl,
}: {
    glob: LazyGlob
    mdast: Root
    baseUrl: string
}): Promise<EagerModules> {
    const imports = extractImports(mdast)
    if (imports.length === 0) return {}

    const keys = Object.keys(glob)
    const result: EagerModules = {}

    await Promise.all(
        imports.map(async (imp) => {
            const resolved = resolveModulePath(imp.source, baseUrl, keys)
            if (!resolved || !glob[resolved]) return
            // Avoid loading the same module twice
            if (result[resolved]) return
            result[resolved] = await glob[resolved]()
        }),
    )

    return result
}

// Pure, so bundles that only import the renderer drop mdastic and acorn.
const mdxParser = /* @__PURE__ */ createMdxParser()

/** Parse MDX with the default syntax. Throws `MdxParseError` on MDX syntax errors. */
export function mdxParse(code: string): Root {
    return mdxParser.parse(code)
}
