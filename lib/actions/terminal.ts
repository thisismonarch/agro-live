/**
 * Terminal chat actions (legacy initTerminal 6443-6509, terminalSendMessage/displayTerminalMessage
 * 6527-6563, terminalClearConversation/terminalRestoreChat 6702-6728, setWebPlan's note 6676-6680).
 */
import { generateTerminalResponse, resetTerminalContext, terminalContext, terminalFollowups, terminalTierLabel } from "../terminal/engine";
import { getState, setState, type AppState, type TerminalItem, type TerminalMessage } from "../store";
import type { Plan } from "../data/types";
import { setForm } from "./core";
import { registerPlanHook } from "./runtime-hooks";

type T = AppState["terminal"];
type NewItem = TerminalItem extends infer I ? (I extends TerminalItem ? Omit<I, "id"> : never) : never;

const setT = (fn: (t: T) => Partial<T>) => setState((s) => ({ terminal: { ...s.terminal, ...fn(s.terminal) } }));

/** Appends blocks to the message list (and scrolls to the bottom, as the original did each time). */
function append(t: T, ...items: NewItem[]): Partial<T> {
  let seq = t.seq;
  const added = items.map((i) => ({ ...i, id: ++seq }) as TerminalItem);
  return { items: [...t.items, ...added], seq, scroll: t.scroll + 1 };
}

/** displayTerminalMessage: follow-ups come from the conversation context at the moment it is shown. */
function messageItem(text: string, role: TerminalMessage["role"]): NewItem {
  return role === "user" ? { kind: "user", text } : { kind: "answer", text, followups: terminalFollowups(terminalContext.intent, terminalContext.commodity) };
}

export function initTerminal() {
  if (getState().terminal.initialized) return;
  setT((t) => ({ initialized: true, items: [{ id: t.seq + 1, kind: "welcome", archive: null }], seq: t.seq + 1 }));
  setTimeout(() => setT((t) => ({ focus: t.focus + 1 })), 100);
}

export function terminalSendMessage() {
  const s = getState();
  const value = s.forms.terminalInput ?? "";
  if (!value.trim() || s.terminal.busy) return;
  const userMessage = value.trim();
  setForm("terminalInput", "");
  setT((t) => ({ history: [...t.history, { role: "user", text: userMessage }], busy: true, ...append(t, messageItem(userMessage, "user"), { kind: "typing" }) }));
  setTimeout(() => {
    let response: string;
    try {
      response = generateTerminalResponse(userMessage);
    } catch {
      response =
        "I could not complete that analysis from the available Terminal data. Please try rephrasing the question or provide the missing commodity, market or figures.";
    }
    setT((t) => {
      const base = { ...t, items: t.items.filter((i) => i.kind !== "typing") };
      return { history: [...t.history, { role: "assistant", text: response }], busy: false, ...append(base, messageItem(response, "assistant")), focus: t.focus + 1 };
    });
  }, 180);
}

export function terminalAskSuggestion(question: string) {
  setForm("terminalInput", question);
  terminalSendMessage();
}

export function terminalClearConversation() {
  const t = getState().terminal;
  let archive = t.archive;
  if (t.history.length) {
    const first = t.history.find((m) => m.role === "user");
    const title = first ? String(first.text).replace(/[<>]/g, "").slice(0, 60) : "Conversation";
    archive = [...archive, { title, when: new Date().toLocaleString(), messages: t.history.slice() }];
    if (archive.length > 20) archive = archive.slice(1);
  }
  resetTerminalContext();
  // The welcome lists previous chats newest first; each button restores its chat by index.
  const list = archive
    .map((c, index) => ({ title: c.title, when: c.when, index }))
    .slice()
    .reverse();
  setT((tt) => ({ archive, history: [], items: [{ id: tt.seq + 1, kind: "welcome", archive: list }], seq: tt.seq + 1 }));
}

export function terminalRestoreChat(index: number) {
  const t = getState().terminal;
  const chat = t.archive[index];
  if (!chat) return;
  let archive = t.archive.slice();
  if (t.history.length) archive.push({ title: "Earlier conversation", when: new Date().toLocaleString(), messages: t.history.slice() });
  archive.splice(index, 1);
  const history = chat.messages.slice();
  setT((tt) => ({ archive, history, ...append({ ...tt, items: [] }, ...history.map((m) => messageItem(m.text, m.role))) }));
}

// setWebPlan: once the Terminal has been opened, a plan change posts a note (not kept in the history).
registerPlanHook((plan) => {
  if (!getState().terminal.initialized) return;
  setT((t) => append(t, messageItem(`Plan updated: your Terminal access is now ${terminalTierLabel(plan as Plan)}.`, "assistant")));
});
