import React from "react";
import { MindMapDiagram, parseMindMap, RichTextContent } from "@/shared/ui";

export function FormattedMessageContent({ content }: { content: string }) {
  const mindMap = parseMindMap(content);
  if (!mindMap) {
    return <RichTextContent content={content} />;
  }

  return <MindMapDiagram title={mindMap.title} branches={mindMap.branches} />;
}
