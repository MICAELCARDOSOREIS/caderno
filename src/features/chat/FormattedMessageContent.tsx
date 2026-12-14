import React from "react";
import { RichTextContent } from "@/shared/ui";

export function FormattedMessageContent({ content }: { content: string }) {
  const [title, ...branches] = content.trim().split(/\r?\n###\s+/);
  if (!/^## Mapa mental:\s*\S[^\n]*$/i.test(title.trim()) || !branches.length ||
    !branches.every(branch => /^[^\n]+\r?\n\s*[-*] /.test(branch))) {
    return <RichTextContent content={content} />;
  }

  return (
    <section aria-label="Mapa mental" className="py-2">
      <h3 className="w-fit rounded-lg border border-current/25 px-3 py-2 font-semibold">
        {title.slice(3).trim()}
      </h3>
      <div className="ml-4 border-l border-current/25">
        {branches.map((branch, index) => {
          const [name, ...items] = branch.trim().split(/\r?\n/);
          return (
            <details key={index} open className="relative pl-6 pt-3 before:absolute before:left-0 before:top-6 before:w-5 before:border-t before:border-current/25">
              <summary className="cursor-pointer font-medium leading-6">{name.replace(/\*\*/g, "")}</summary>
              <div className="pl-4"><RichTextContent content={items.join("\n")} /></div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
