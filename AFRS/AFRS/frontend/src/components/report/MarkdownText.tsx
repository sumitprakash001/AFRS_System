// Small Markdown renderer for AI report text: headings, bullet/numbered
// lists, tables, paragraphs and **bold**. No extra packages needed.
import { Fragment, ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  // Split on **bold** and render the bold parts
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i} className="font-semibold text-stone-900">{part.slice(2, -2)}</strong>;
    }
    // Drop leftover single * used for italics
    return <Fragment key={i}>{part.replace(/(?<!\*)\*(?!\*)/g, '')}</Fragment>;
  });
}

function splitRow(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
}

export default function MarkdownText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) { i++; continue; }

    // Table: consecutive lines starting with |
    if (trimmed.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = splitRow(lines[i]);
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells); // skip |---| lines
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={blocks.length} className="overflow-x-auto my-3">
          <table className="min-w-full text-sm border border-stone-200">
            <thead className="bg-stone-50">
              <tr>{head.map((c, j) => <th key={j} className="px-3 py-2 text-left font-semibold border-b border-stone-200">{renderInline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, k) => (
                <tr key={k} className="border-b border-stone-200 last:border-0">
                  {r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{renderInline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Heading
    const heading = trimmed.match(/^#{1,6}\s+(.*)$/);
    if (heading) {
      blocks.push(<h4 key={blocks.length} className="font-semibold text-stone-900 mt-4 mb-1">{renderInline(heading[1])}</h4>);
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={blocks.length} className="list-disc pl-6 space-y-1 my-2">
          {items.map((it, k) => <li key={k}>{renderInline(it)}</li>)}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={blocks.length} className="list-decimal pl-6 space-y-1 my-2">
          {items.map((it, k) => <li key={k}>{renderInline(it)}</li>)}
        </ol>
      );
      continue;
    }

    // Paragraph: gather lines until a blank line or another block starts
    const para: string[] = [];
    while (
      i < lines.length && lines[i].trim() &&
      !/^(#{1,6}\s|[-*•]\s|\d+[.)]\s|\|)/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(<p key={blocks.length} className="my-2 leading-relaxed">{renderInline(para.join(' '))}</p>);
  }

  return <div className="text-stone-700">{blocks}</div>;
}
