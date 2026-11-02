---
'safe-mdx': major
---

safe-mdx now parses with [mdastic](https://github.com/remorses/mdastic) only. remark, unified and micromark are no longer dependencies, and `mdxParse` is much faster. It returns the same tree as before, including positions and `data.estree`. Syntax errors are `MdxParseError` instances (re-exported from `safe-mdx/parse`) with the same `name`, `message`, `reason`, `line`, `column`, `place`, `ruleId`, `source` and `url` as remark's VFileMessage.

Breaking changes: `createMdxProcessor`, `mdxProcessor`, `MdxProcessor`, `MdxProcessorOptions`, `remarkMarkAndUnravel`, `remarkHtmlToMdx` and `remarkMdxJsxNormalize` are removed. Use `createMdxParser({ syntax, transforms })`, `markAndUnravel(tree)`, `htmlToMdx(tree, options)` and `normalizeMdxJsx(tree)` instead. `RemarkHtmlToMdxOptions` is renamed to `HtmlToMdxOptions`. Public types (`Root`, `RootContent`, `MyRootContent`) now come from mdastic instead of `mdast`, and the `hProperties` data augmentation moved to the `mdastic` module. `parseMarkdownIncremental({ processor })` only accepts a `createMdxParser()` parser.

```ts
import { visit } from 'mdastic'
import { remarkTransform } from 'mdastic/remark'
import { createMdxParser } from 'safe-mdx/parse'

const parser = createMdxParser({
    transforms: [
        (tree) => visit(tree, 'text', (node) => { node.value = node.value.trim() }),
        // sync, tree-only remark plugins still work
        remarkTransform(myRemarkPlugin),
    ],
})
const mdast = parser.parse('# Hello')
```
