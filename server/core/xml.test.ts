// Reading the XML that Exchange answers with.
import { expect, test } from 'vitest';
import { at, escapeXml, findAll, parseXml, textAt } from './xml.ts';

test('elements, attributes, entities and CDATA are read', () => {
  const root = parseXml(
    '<?xml version="1.0"?>\n<s:A xmlns:s="x"><!-- c --><t:B Id="1/+=&quot;a>b"/><t:B Id=\'2\'>דנה &amp; &lt;נעה&gt; &#1513;&#x5DC;<![CDATA[<x>]]></t:B></s:A>'
  );
  const nodes = findAll(root, 'B');
  expect(nodes.map(({ attributes }) => attributes.Id)).toEqual(['1/+="a>b', '2']);
  expect(nodes[1].text).toBe('דנה & <נעה> של<x>');
  expect(at(root, 'B', 'C')).toBeUndefined();
  expect(textAt(root, 'missing')).toBe('');
});

test('what was escaped reads back the same', () => {
  const value = `"a" <b> & 'c' ]]>`;
  expect(parseXml(`<a b="${escapeXml(value)}">${escapeXml(value)}</a>`)).toMatchObject({
    text: value,
    attributes: { b: value },
  });
  expect(escapeXml('a\u0000\u000bb')).toBe('ab');
});

test('anything else is refused', () => {
  for (const source of ['', 'text', '<html><br></html>', '<a><b></a></b>', '<a/><b/>', '<a>'])
    expect(parseXml(source)).toBeNull();
  expect(parseXml('<!DOCTYPE html><html></html>')).toBeNull();
});
