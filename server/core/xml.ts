// Reads the XML of old services (Exchange). Only what their answers hold: no DTD, and unknown entities stay as text.

/** An element. Names come without their namespace prefix. */
export type XmlNode = {
  name: string;
  attributes: Record<string, string>;
  children: XmlNode[];
  /** The text directly inside it. */
  text: string;
};

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

function decode(raw: string): string {
  return raw.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name] ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/** Text that is safe inside an element or an attribute. */
export const escapeXml = (value: string): string =>
  value
    // Characters that XML does not allow at all.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const localName = (name: string) => name.slice(name.indexOf(':') + 1);

/** The root element, or null when this is not XML. */
export function parseXml(source: string): XmlNode | null {
  const top: XmlNode = { name: '', attributes: {}, children: [], text: '' };
  const open = [top];
  const tokens =
    /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let end = 0;
  for (const token of source.trim().matchAll(tokens)) {
    if (token.index !== end) return null;
    end += token[0].length;
    const [, cdata, closing, opening, attributes, empty, text] = token;
    const current = open[open.length - 1];
    if (cdata !== undefined) current.text += cdata;
    else if (text !== undefined) current.text += decode(text);
    else if (closing) {
      if (open.length === 1 || current.name !== localName(closing)) return null;
      open.pop();
    } else if (opening) {
      const node: XmlNode = { name: localName(opening), attributes: {}, children: [], text: '' };
      for (const [, name, quoted] of attributes.matchAll(/([^\s=]+)\s*=\s*("[^"]*"|'[^']*')/g))
        node.attributes[localName(name)] = decode(quoted.slice(1, -1));
      current.children.push(node);
      if (!empty) open.push(node);
    }
  }
  const complete = open.length === 1 && end === source.trim().length && !top.text.trim();
  return complete && top.children.length === 1 ? top.children[0] : null;
}

/** Every element with this name, at any depth. */
export const findAll = (node: XmlNode | undefined, name: string): XmlNode[] =>
  (node?.children ?? []).flatMap((child) => [
    ...(child.name === name ? [child] : []),
    ...findAll(child, name),
  ]);

/** The element at a path of direct children, e.g. `at(message, 'From', 'Mailbox')`. */
export const at = (node: XmlNode | undefined, ...path: string[]): XmlNode | undefined =>
  path.reduce(
    (current: XmlNode | undefined, name) => current?.children.find((child) => child.name === name),
    node
  );

/** The text at a path of direct children, '' when it is missing. */
export const textAt = (node: XmlNode | undefined, ...path: string[]): string =>
  at(node, ...path)?.text ?? '';
