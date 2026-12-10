import { describe, it, expect } from 'vitest'
import { escapeHtml } from './escapeHtml'

describe('escapeHtml', () => {
  it('escapes ampersand', () => expect(escapeHtml('a&b')).toBe('a&amp;b'))
  it('escapes less than', () => expect(escapeHtml('a<b')).toBe('a&lt;b'))
  it('escapes greater than', () => expect(escapeHtml('a>b')).toBe('a&gt;b'))
  it('escapes double quote', () => expect(escapeHtml('a"b')).toBe('a&quot;b'))
  it('escapes single quote', () => expect(escapeHtml("a'b")).toBe('a&#39;b'))
  it('does not double-escape in a mixed string', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
  })
  it('turns null into an empty string', () => expect(escapeHtml(null)).toBe(''))
  it('turns undefined into an empty string', () => expect(escapeHtml(undefined)).toBe(''))
  it('converts a number', () => expect(escapeHtml(12.5)).toBe('12.5'))
  it('neutralises a script tag', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;')
  })
})
