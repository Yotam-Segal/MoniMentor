import { Fragment } from 'react';
import { linkTasks } from '@/components/projects/TaskLink.tsx';

// Minimal markdown renderer (headings, bullets, bold, links to our own screens) – avoids an extra dependency.
// A link that leads out of the app stays plain text: the model may have read it in someone else's content.
const inline = (text) =>
  text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(#\/[^\s)]+\))/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\((#\/[^\s)]+)\)$/);
    if (link)
      return (
        <a key={i} href={link[2]}>
          {link[1]}
        </a>
      );
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={i}>{linkTasks(part.slice(2, -2))}</strong>;
    return <Fragment key={i}>{linkTasks(part)}</Fragment>;
  });

export default function Markdown({ text }) {
  const blocks = [];
  let list = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`u${blocks.length}`}>{list}</ul>);
    list = [];
  };
  text.split('\n').forEach((line, i) => {
    const h = line.match(/^#{1,3}\s+(.*)/);
    const li = line.match(/^\s*[-*]\s+(.*)/);
    if (li) list.push(<li key={i}>{inline(li[1])}</li>);
    else {
      flush();
      if (h) blocks.push(<h3 key={i}>{inline(h[1])}</h3>);
      else if (line.trim()) blocks.push(<p key={i}>{inline(line)}</p>);
    }
  });
  flush();
  return <div className="md">{blocks}</div>;
}
