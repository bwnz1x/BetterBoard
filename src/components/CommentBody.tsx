import { useState } from "react";
import type { CommentToken } from "../lib/types";

export interface QuoteHandlers {
  onQuoteHover?: (postNo: number, rect: DOMRect) => void;
  onQuoteLeave?: () => void;
  onQuoteClick?: (postNo: number) => void;
  onCrossBoardClick?: (board: string, threadId: number) => void;
}

export function CommentBody({ tokens, ...h }: { tokens: CommentToken[] } & QuoteHandlers) {
  if (!tokens.length) return null;
  return (
    <div className="text-[14px] leading-[22px] text-[var(--text-primary)] break-words whitespace-pre-wrap">
      {tokens.map((t, i) => (
        <TokenView key={i} token={t} h={h} />
      ))}
    </div>
  );
}

function TokenView({ token, h }: { token: CommentToken; h: QuoteHandlers }) {
  switch (token.kind) {
    case "break":
      return <br />;
    case "text":
      return <>{token.text}</>;
    case "greentext":
      return <span className="text-[var(--greentext)]">{token.text}</span>;
    case "code":
      return (
        <pre className="my-2 overflow-x-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3 font-mono-tabular text-[12px] leading-[18px] text-[var(--text-secondary)]">
          <code>{token.text}</code>
        </pre>
      );
    case "spoiler":
      return <SpoilerSpan tokens={token.children} h={h} />;
    case "quotelink":
      if (token.crossBoard && token.crossThread) {
        return (
          <button
            type="button"
            onClick={() => h.onCrossBoardClick?.(token.crossBoard!, token.crossThread!)}
            className="inline-flex items-center rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[12px] leading-[16px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
          >
            &gt;&gt;&gt;/{token.crossBoard}/{token.postNo}
          </button>
        );
      }
      if (token.isDead) {
        return <span className="font-mono-tabular text-[12px] text-[var(--text-muted)] line-through">&gt;&gt;{token.postNo}</span>;
      }
      return (
        <button
          type="button"
          onMouseEnter={(e) => h.onQuoteHover?.(token.postNo, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={() => h.onQuoteLeave?.()}
          onClick={() => h.onQuoteClick?.(token.postNo)}
          className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[12px] leading-[16px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)]"
        >
          <span>&gt;&gt;{token.postNo}</span>
          {token.isOp && <span className="text-[11px] font-medium text-[var(--accent)]">OP</span>}
        </button>
      );
  }
}

function SpoilerSpan({ tokens, h }: { tokens: CommentToken[]; h: QuoteHandlers }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <span
      className="chan-spoiler"
      data-revealed={revealed}
      onClick={() => setRevealed((r) => !r)}
      title="Click to reveal spoiler"
    >
      {tokens.map((c, i) => (
        <TokenView key={i} token={c} h={h} />
      ))}
    </span>
  );
}
