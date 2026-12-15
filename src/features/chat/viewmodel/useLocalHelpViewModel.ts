"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { chatUseCases as defaultChatUseCases } from "../di/container";
import type { LocalHelpReply } from "../model/ChatTypes";
import type { IChatUseCases } from "../usecase/IChatUseCases";

export interface LocalHelpQuestion {
  id: number;
  question: string;
}

export interface LocalHelpTurn extends LocalHelpQuestion {
  reply: LocalHelpReply;
}

interface LocalHelpSession {
  history: LocalHelpTurn[];
  pending: LocalHelpQuestion[];
  current?: LocalHelpTurn;
}

type Action =
  | { type: "submit"; entry: LocalHelpQuestion }
  | { type: "cancel" | "finish"; id: number }
  | { type: "clear" };

const EMPTY_SESSION: LocalHelpSession = { history: [], pending: [] };

export interface LocalHelpState {
  history: LocalHelpTurn[];
  pending: LocalHelpQuestion[];
  current: LocalHelpTurn | undefined;
  draft: string;
  visibleLength: number;
  lastReply: LocalHelpReply | undefined;
  started: boolean;
}

export interface LocalHelpActions {
  setDraft: (value: string) => void;
  submit: (text: string) => void;
  submitDraft: () => void;
  cancel: (id: number) => void;
  clear: () => void;
}

/**
 * ViewModel do atendimento local offline do Chat.
 */
export function useLocalHelpViewModel(
  useCases: IChatUseCases = defaultChatUseCases,
): [LocalHelpState, LocalHelpActions] {
  const reducer = useCallback(
    (session: LocalHelpSession, action: Action): LocalHelpSession => {
      const advance = (
        history: LocalHelpTurn[],
        pending: LocalHelpQuestion[],
      ): LocalHelpSession => {
        const [next, ...rest] = pending;
        if (!next) return { history, pending: [] };
        return {
          history,
          pending: rest,
          current: {
            ...next,
            reply: useCases.replyLocalHelp(next.question, history.at(-1)?.reply),
          },
        };
      };

      const { current, history, pending } = session;
      if (action.type === "clear") return EMPTY_SESSION;
      if (action.type === "submit") {
        const queue = [...pending, action.entry];
        return current ? { ...session, pending: queue } : advance(history, queue);
      }
      if (action.type === "cancel" && current?.id !== action.id) {
        return { ...session, pending: pending.filter((q) => q.id !== action.id) };
      }
      if (!current || current.id !== action.id) return session;
      return advance(
        [
          ...history,
          action.type === "finish"
            ? current
            : { ...current, reply: { text: "Resposta interrompida." } },
        ],
        pending,
      );
    },
    [useCases],
  );

  const [session, dispatch] = useReducer(reducer, EMPTY_SESSION);
  const { current, pending, history } = session;
  const [draft, setDraft] = useState("");
  const [progress, setProgress] = useState({ id: 0, length: 0 });
  const seq = useRef(0);

  const visibleLength =
    current && progress.id === current.id ? progress.length : 48;

  useEffect(() => {
    if (!current) return;
    const complete = () => dispatch({ type: "finish", id: current.id });
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      complete();
      return;
    }
    let length = 48;
    const timer = window.setInterval(() => {
      length += 12;
      if (length >= current.reply.text.length) {
        window.clearInterval(timer);
        complete();
      } else {
        setProgress({ id: current.id, length });
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [current]);

  const submit = useCallback((text: string) => {
    const question = text.trim();
    if (!question) return;
    dispatch({ type: "submit", entry: { id: ++seq.current, question } });
  }, []);

  const submitDraft = useCallback(() => {
    submit(draft);
    setDraft("");
  }, [draft, submit]);

  const cancel = useCallback((id: number) => {
    dispatch({ type: "cancel", id });
  }, []);

  const clear = useCallback(() => {
    dispatch({ type: "clear" });
    setDraft("");
  }, []);

  const lastReply = history.at(-1)?.reply;
  const started = Boolean(current) || history.length > 0;

  return [
    {
      history,
      pending,
      current,
      draft,
      visibleLength,
      lastReply,
      started,
    },
    {
      setDraft,
      submit,
      submitDraft,
      cancel,
      clear,
    },
  ];
}
