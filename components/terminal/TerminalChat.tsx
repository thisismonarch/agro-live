"use client";
/**
 * Agrofix Terminal chat (legacy initTerminal markup 6449-6481, terminalFormatText 6514-6521,
 * displayTerminalMessage 6549-6563, terminalWelcomeHtml 6702-6706).
 * Buttons that had an onclick attribute mentioning "terminal" carry .onclick-terminal (dark-mode style);
 * follow-up buttons had a click listener instead, so they don't.
 */
import { Fragment, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { initTerminal, terminalAskSuggestion, terminalClearConversation, terminalRestoreChat, terminalSendMessage } from "@/lib/actions/terminal";
import { setForm } from "@/lib/actions/core";
import { terminalTierBadge } from "@/lib/terminal/engine";
import { useApp, type TerminalItem } from "@/lib/store";

const BR = "\u0000";

/** "**bold**" → <strong>, with line breaks kept (a bold run may span a break, as in the original). */
function inline(text: string): ReactNode[] {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => {
    const pieces = part.split(BR).flatMap((t, j) => (j ? [<br key={`b${j}`} />, t] : [t]));
    return i % 2 ? <strong key={i}>{pieces}</strong> : <Fragment key={i}>{pieces}</Fragment>;
  });
}

/** terminalFormatText: blank lines split paragraphs; a block made only of "- " lines is a list. */
function formatText(text: string): ReactNode[] {
  return text.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n");
    if (lines.every((line) => /^\s*[-•]\s+/.test(line)))
      return (
        <ul key={i}>
          {lines.map((line, j) => (
            <li key={j}>{inline(line.replace(/^\s*[-•]\s+/, ""))}</li>
          ))}
        </ul>
      );
    return <p key={i}>{inline(lines.join(BR))}</p>;
  });
}

function Prompts({ items }: { items: [string, string][] }) {
  return (
    <div className="ag-terminal-prompts">
      {items.map(([q, label]) => (
        <button key={label} type="button" className="onclick-terminal" onClick={() => terminalAskSuggestion(q)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Item({ item }: { item: TerminalItem }) {
  switch (item.kind) {
    case "welcome":
      return item.archive === null ? (
        <article className="ag-terminal-welcome">
          <div className="ag-terminal-welcome-kicker">AGROFIX INTELLIGENCE</div>
          <h3>What would you like to understand?</h3>
          <p>
            Ask a question naturally. I can analyse the commodity data currently available in this Terminal, compare markets, explain risks and work
            through calculations with you.
          </p>
          <Prompts
            items={[
              ["Compare maize prices across the available markets", "Compare maize markets"],
              ["What is driving the current cocoa market outlook?", "Explain cocoa outlook"],
              ["Estimate the cost of buying 25 tonnes of rice", "Estimate procurement cost"],
              ["What risks should I monitor for wheat?", "Explore commodity risks"],
            ]}
          />
          <div className="ag-terminal-data-note">
            Answers identify when information is based on Agrofix demo reference data. Estimates are not live quotes or transaction offers.
          </div>
        </article>
      ) : (
        <article className="ag-terminal-welcome">
          <div className="ag-terminal-welcome-kicker">NEW CONVERSATION</div>
          <h3>What would you like to understand?</h3>
          <p>Ask about a commodity, compare markets or work through a calculation.</p>
          <Prompts
            items={[
              ["Compare maize prices across the available markets", "Compare maize markets"],
              ["Explain the current cocoa market outlook", "Explain cocoa outlook"],
              ["Estimate the cost of buying 25 tonnes of rice", "Estimate procurement cost"],
            ]}
          />
          {item.archive.length > 0 && (
            <div className="ag-terminal-archive">
              <div className="ag-terminal-welcome-kicker">PREVIOUS CHATS</div>
              {item.archive.map((c) => (
                <button key={c.index} type="button" className="onclick-terminal" onClick={() => terminalRestoreChat(c.index)}>
                  <strong>{c.title}</strong>
                  <span>{c.when}</span>
                </button>
              ))}
            </div>
          )}
        </article>
      );
    case "user":
      return <div className="ag-terminal-user">{item.text}</div>;
    case "typing":
      return (
        <div className="ag-terminal-typing" id="terminalTyping">
          Agrofix is analysing the question…
        </div>
      );
    case "answer":
      return (
        <div className="ag-terminal-answer">
          <div className="ag-terminal-answer-label">AGROFIX ANALYSIS</div>
          {formatText(item.text)}
          {item.followups.length > 0 && (
            <div className="ag-terminal-followups">
              {item.followups.map((q) => (
                <button key={q} type="button" onClick={() => terminalAskSuggestion(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>
      );
  }
}

/** The message list's scroll position survives page switches, as the original's hidden page kept it. */
let savedScroll: number | null = null;

export default function TerminalChat() {
  const t = useApp((s) => s.terminal);
  const plan = useApp((s) => s.plan);
  const input = useApp((s) => s.forms.terminalInput ?? "");
  const messages = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const items: TerminalItem[] = t.initialized ? t.items : [{ id: 0, kind: "welcome", archive: null }];

  useEffect(() => {
    initTerminal();
  }, []);

  useLayoutEffect(() => {
    const el = messages.current;
    if (!el) return;
    if (savedScroll !== null) el.scrollTop = savedScroll;
    return () => {
      savedScroll = el.scrollTop;
    };
  }, []);

  const firstScroll = useRef(t.scroll);
  useLayoutEffect(() => {
    if (t.scroll === firstScroll.current) return;
    const el = messages.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [t.scroll]);

  const firstFocus = useRef(t.focus);
  useEffect(() => {
    if (t.focus !== firstFocus.current) box.current?.focus();
  }, [t.focus]);

  return (
    <div id="terminalTab" className="sub-tab">
      <section className="ag-terminal-shell" aria-label="Agrofix Terminal assistant">
        <header className="ag-terminal-header">
          <div className="ag-terminal-mark">✳</div>
          <div className="ag-terminal-heading">
            <h2>Agrofix Terminal</h2>
            <p>Your agricultural commodity intelligence workspace</p>
          </div>
          <button type="button" className="ag-terminal-clear onclick-terminal" onClick={terminalClearConversation} title="Start a new conversation">
            New chat
          </button>
        </header>
        <div className="ag-terminal-capabilities">
          <span>Commodity analysis</span>
          <span>Price comparisons</span>
          <span>Market calculations</span>
          <span>Risk context</span>
          <span className="ag-terminal-tier" id="terminalTierBadge">
            {terminalTierBadge(plan)}
          </span>
        </div>
        <div id="terminalMessages" className="ag-terminal-messages" aria-live="polite" ref={messages}>
          {items.map((i) => (
            <Item key={i.id} item={i} />
          ))}
        </div>
        <footer className="ag-terminal-composer-wrap">
          <div className="ag-terminal-composer">
            <textarea
              id="terminalInput"
              ref={box}
              rows={1}
              placeholder="Ask Agrofix about a commodity, market, price or calculation…"
              aria-label="Ask Agrofix Terminal"
              value={input}
              onChange={(e) => setForm("terminalInput", e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  terminalSendMessage();
                }
              }}
            />
            <button id="terminalSendBtn" type="button" className="onclick-terminal" onClick={terminalSendMessage} aria-label="Send question" disabled={t.busy}>
              Send <span>↑</span>
            </button>
          </div>
          <div className="ag-terminal-footnote">
            <span>Enter to send · Shift + Enter for a new line</span>
            <span>Market information may be illustrative or delayed</span>
          </div>
        </footer>
      </section>
    </div>
  );
}
