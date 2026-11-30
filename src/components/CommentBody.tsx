import { useState } from "react";
import type { CommentToken } from "../lib/types";

interface CommentBodyProps {
  tokens: CommentToken[];
  onQuoteHover?: (postNo: number, rect: DOMRect) => void;
  onQuoteLeave?: () => void;
  onQuoteClick?: (postNo: number) => void;
  onCrossBoardClick?: (board: string, threadId: number) => void;
}

export function CommentBody({
  tokens,
  onQuoteHover,
  onQuoteLeave,
  onQuoteClick,
  onCrossBoardClick,
}: CommentBodyProps) {
  if (tokens.length === 0) return null;

  return (
    <div className="text-[14.5px] leading-[22px] text-[var(--text-primary)] break-words whitespace-pre-wrap">
      {tokens.map((token, idx) => (
        <TokenView
          key={idx}
          token={token}
          onQuoteHover={onQuoteHover}
          onQuoteLeave={onQuoteLeave}
          onQuoteClick={onQuoteClick}
          onCrossBoardClick={onCrossBoardClick}
        />
      ))}
    </div>
  );
}

function TokenView({
  token,
  onQuoteHover,
  onQuoteLeave,
  onQuoteClick,
  onCrossBoardClick,
}: {
  token: CommentToken;
  onQuoteHover?: (postNo: number, rect: DOMRect) => void;
  onQuoteLeave?: () => void;
  onQuoteClick?: (postNo: number) => void;
  onCrossBoardClick?: (board: string, threadId: number) => void;
}) {
  switch (token.kind) {
    case "break":
      return <br />;
    case "text":
      return <>{token.text}</>;
    case "greentext":
      return <span className="text-[var(--greentext)]">{token.text}</span>;
    case "code":
      return (
        <pre className="my-2 overflow-x-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3 font-mono-tabular text-[12.5px] leading-[18px] text-[var(--text-secondary)]">
          <code>{token.text}</code>
        </pre>
      );
    case "spoiler":
      return (
        <SpoilerSpan
          childrenTokens={token.children}
          onQuoteHover={onQuoteHover}
          onQuoteLeave={onQuoteLeave}
          onQuoteClick={onQuoteClick}
          onCrossBoardClick={onCrossBoardClick}
        />
      );
    case "quotelink": {
      if (token.crossBoard && token.crossThread) {
        return (
          <button
            type="button"
            onClick={() =>
              onCrossBoardClick?.(token.crossBoard!, token.crossThread!)
            }
            className="inline-flex items-center rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[12px] leading-[16px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
          >
            &gt;&gt;&gt;/{token.crossBoard}/{token.postNo}
          </button>
        );
      }

      if (token.isDead) {
        return (
          <span className="font-mono-tabular text-[12.5px] text-[var(--text-muted)] line-through">
            &gt;&gt;{token.postNo}
          </span>
        );
      }

      return (
        <button
          type="button"
          onMouseEnter={(e) =>
            onQuoteHover?.(
              token.postNo,
              e.currentTarget.getBoundingClientRect(),
            )
          }
          onMouseLeave={() => onQuoteLeave?.()}
          onClick={() => onQuoteClick?.(token.postNo)}
          className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[12px] leading-[16px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)]"
        >
          <span>&gt;&gt;{token.postNo}</span>
          {token.isOp && (
            <span className="text-[11px] font-medium text-[var(--accent)]">
              OP
            </span>
          )}
        </button>
      );
    }
  }
}

function SpoilerSpan({
  childrenTokens,
  onQuoteHover,
  onQuoteLeave,
  onQuoteClick,
  onCrossBoardClick,
}: {
  childrenTokens: CommentToken[];
  onQuoteHover?: (postNo: number, rect: DOMRect) => void;
  onQuoteLeave?: () => void;
  onQuoteClick?: (postNo: number) => void;
  onCrossBoardClick?: (board: string, threadId: number) => void;
}) {
  const [revealed, setRevealed] = useState(false);

  return (
    <span
      className="chan-spoiler"
      data-revealed={revealed}
      onClick={() => setRevealed((r) => !r)}
      title="Click to reveal spoiler"
    >
      {childrenTokens.map((child, idx) => (
        <TokenView
          key={idx}
          token={child}
          onQuoteHover={onQuoteHover}
          onQuoteLeave={onQuoteLeave}
          onQuoteClick={onQuoteClick}
          onCrossBoardClick={onCrossBoardClick}
        />
      ))}
    </span>
  );
}
