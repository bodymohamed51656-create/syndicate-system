import { parseAiBlocks, parseInlineTokens } from "../../utils/formatAiText";

function InlineRichText({ text }) {
  const tokens = parseInlineTokens(text);
  return tokens.map((tok, idx) => {
    if (tok.type === "bold") {
      return (
        <strong key={idx} className="font-bold text-on-surface">
          {tok.value}
        </strong>
      );
    }
    if (tok.type === "code") {
      return (
        <code
          key={idx}
          dir="ltr"
          className="mx-0.5 inline-block rounded bg-surface-container px-1.5 py-0.5 font-mono text-[13px] font-semibold text-on-primary-tint"
        >
          {tok.value}
        </code>
      );
    }
    return <span key={idx}>{tok.value}</span>;
  });
}

export default function FormattedAiText({ text = "" }) {
  const blocks = parseAiBlocks(text);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 font-body text-[15px] leading-[1.95] text-on-surface">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <h3
              key={idx}
              className={`font-headline text-title-md font-bold text-on-primary-tint ${
                idx > 0 ? "mt-2" : ""
              }`}
            >
              {block.content}
            </h3>
          );
        }

        if (block.type === "divider") {
          return <hr key={idx} className="my-1 border-surface-container" />;
        }

        if (block.type === "code") {
          return (
            <pre
              key={idx}
              dir="ltr"
              className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-low p-3.5 text-left font-mono text-mono-md leading-relaxed text-on-surface"
            >
              <code>{block.content}</code>
            </pre>
          );
        }

        if (block.type === "quote") {
          return (
            <div
              key={idx}
              className="rounded-lg border border-primary/20 bg-primary-tint/45 px-4 py-2.5 text-[14px] leading-relaxed text-on-primary-tint"
            >
              <InlineRichText text={block.content} />
            </div>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={idx} className="flex flex-col gap-2 pr-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <InlineRichText text={item} />
                  </span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={idx} className="flex flex-col gap-2.5 pr-0.5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2.5">
                  <span className="tabular-nums mt-1 flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-md bg-primary-tint px-1.5 font-label text-label-sm font-bold text-on-primary-tint">
                    {item.num}
                  </span>
                  <span className="min-w-0 flex-1">
                    <InlineRichText text={item.text} />
                  </span>
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} className="text-on-surface">
            <InlineRichText text={block.content} />
          </p>
        );
      })}
    </div>
  );
}
