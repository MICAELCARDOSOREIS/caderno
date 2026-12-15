import React from "react";
import { HtmlPreviewBlock, MindMapDiagram, parseMindMap, RichTextContent } from "@/shared/ui";

const HTML_BLOCK_RE = /```html\s*\r?\n([\s\S]*?)```/gi;

export function FormattedMessageContent({ content }: { content: string }) {
  const mindMap = parseMindMap(content);
  if (mindMap) {
    return <MindMapDiagram title={mindMap.title} branches={mindMap.branches} />;
  }

  const matches = [...content.matchAll(HTML_BLOCK_RE)];
  if (matches.length === 0) {
    return <RichTextContent content={content} />;
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    const textBefore = content.slice(cursor, start).trim();
    if (textBefore) {
      parts.push(<RichTextContent key={`text-${index}`} content={textBefore} />);
    }
    const html = match[1].trim();
    if (html) {
      parts.push(<HtmlPreviewBlock key={`html-${index}`} html={html} />);
    }
    cursor = start + match[0].length;
  });

  const tail = content.slice(cursor).trim();
  if (tail) {
    parts.push(<RichTextContent key="text-tail" content={tail} />);
  }

  return <div className="space-y-2">{parts}</div>;
}
