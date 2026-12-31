import React from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

interface MathRendererProps {
  text: string;
  className?: string;
}

export default function MathRenderer({ text, className = "" }: MathRendererProps) {
  if (!text) return null;

  // Split text on $$...$$ (block) and $...$ (inline) math delimiters
  const parts = String(text).split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const formula = part.slice(2, -2).trim();
          const html = katex.renderToString(formula, {
            displayMode: true,
            throwOnError: false,
            strict: false,
            trust: false,
          });
          return (
            <span
              key={index}
              className="block my-1 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const formula = part.slice(1, -1).trim();
          const html = katex.renderToString(formula, {
            displayMode: false,
            throwOnError: false,
            strict: false,
            trust: false,
          });
          return (
            <span
              key={index}
              className="inline-block align-middle mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return <span key={index}>{part}</span>;
      })}
    </span>
  );
}
