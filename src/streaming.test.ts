import { expect, test } from 'vitest'
import { completeJsxTags } from './streaming.tsx'

test('completes open tags', () => {
    expect(completeJsxTags('<div><span>')).toBe('<div><span></span></div>')
})

test('ignores attribute whitespace like before', () => {
    expect(completeJsxTags('<A  x="1"  ><b/>')).toBe('<A  x="1"  ><b/></A>')
})

test('unterminated tags with long whitespace run finish quickly', () => {
    const start = performance.now()
    completeJsxTags('<a' + ' '.repeat(40_000))
    expect(performance.now() - start).toBeLessThan(100)
})

test('many unterminated tag starts finish quickly', () => {
    const start = performance.now()
    completeJsxTags('<a '.repeat(40_000))
    expect(performance.now() - start).toBeLessThan(500)
})

test('unterminated tag starts after an earlier close finish quickly', () => {
    const start = performance.now()
    completeJsxTags('<b>' + '<a '.repeat(40_000))
    expect(performance.now() - start).toBeLessThan(500)
})
