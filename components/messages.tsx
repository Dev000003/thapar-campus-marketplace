"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MessageSquare, Send } from "lucide-react";
import { classroom, history, sendMessage, supabase } from "@/lib/market";
import type { Conversation, Message } from "@/lib/types";
import { useMarket, explain } from "./store";
import { Empty, Heading } from "./common";
export function Messages({ thread }: { thread?: string }) {
  const { data, refresh } = useMarket(),
    actor = data.account!.id,
    active = data.conversations.find((c) => c.id === thread);
  const [lines, setLines] = useState<Message[]>([]),
    [body, setBody] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [connected, setConnected] = useState(false);
  const generation = useRef(0),
    end = useRef<HTMLDivElement>(null),
    retry = useRef<{ thread: string; body: string; id: string } | null>(null);
  const topic = (c: Conversation) =>
    data.listings.find((l) => l.id === c.listing_id)?.title ||
    data.requests.find((r) => r.id === c.request_id)?.title ||
    c.archived_title ||
    "Campus enquiry";
  const other = (c: Conversation) =>
    data.students.find(
      (s) =>
        s.id ===
        data.members.find(
          (m) => m.conversation_id === c.id && m.student_id !== actor,
        )?.student_id,
    )?.full_name || "Student";
  const load = useCallback(async () => {
    if (!thread) return;
    const current = ++generation.current;
    try {
      const rows = await history(thread);
      if (current === generation.current) {
        setLines(rows);
        setError("");
      }
    } catch (e) {
      if (current === generation.current) setError(explain(e));
    }
  }, [thread]);
  useEffect(() => {
    setLines([]);
    setBody("");
    setError("");
    setConnected(false);
    retry.current = null;
    void load();
    // Fetch after subscribing as well. This covers the gap before the subscription is ready.
    const events = classroom
      ? new EventSource("/api/classroom?events=1")
      : null;
    if (events) {
      events.addEventListener("ready", () => {
        setConnected(true);
        void load();
      });
      events.onmessage = (event) => {
        if (JSON.parse(event.data).thread === thread) void load();
        void refresh();
      };
      events.onerror = () => setConnected(false);
    }
    const channel = supabase
      ?.channel("market-inbox-" + actor + "-" + (thread || "all"))
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          if (payload.new.conversation_id === thread) void load();
          void refresh();
        },
      )
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void load();
      });
    const timer = setInterval(() => {
      if (!document.hidden) {
        void load();
        void refresh();
      }
    }, 15000);
    return () => {
      generation.current++;
      clearInterval(timer);
      events?.close();
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [actor, thread, load, refresh]);
  useEffect(() => {
    if (end.current)
      end.current.parentElement?.scrollTo({
        top: end.current.parentElement.scrollHeight,
      });
  }, [lines.length, thread]);
  async function send(e: FormEvent) {
    e.preventDefault();
    const content = body.trim();
    if (!content || !thread || busy) return;
    setBusy(true);
    setError("");
    const id =
      retry.current?.thread === thread && retry.current.body === content
        ? retry.current.id
        : crypto.randomUUID();
    retry.current = { thread, body: content, id };
    try {
      try {
        await sendMessage(id, thread, content);
      } catch (e) {
        if (!(await history(thread)).some((m) => m.id === id)) throw e;
      }
      retry.current = null;
      setBody("");
      await load();
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Messages"
        subtitle="Discuss a price, propose an exchange or agree on a campus pickup."
      />
      <div className="inbox panel">
        <nav className="thread-list" aria-label="Your conversations">
          <h2>
            Conversations <span>{data.conversations.length}</span>
          </h2>
          {data.conversations.length ? (
            data.conversations.map((c) => (
              <Link
                key={c.id}
                href={"/messages/" + c.id}
                className={c.id === thread ? "selected" : ""}
              >
                <strong>{other(c)}</strong>
                <small>{topic(c)}</small>
              </Link>
            ))
          ) : (
            <p>Contact a seller or requester to start a conversation.</p>
          )}
        </nav>
        {active ? (
          <section className="chat">
            <header>
              <div>
                <h2>{other(active)}</h2>
                <small>{topic(active)}</small>
              </div>
              <small>
                {connected ? (classroom ? "Live · demo" : "Live") : "Syncing"}
              </small>
            </header>
            <div className="chat-lines" aria-live="polite">
              {lines.length ? (
                lines.map((m) => (
                  <div
                    className={
                      "bubble " + (m.sender_id === actor ? "mine" : "")
                    }
                    key={m.id}
                  >
                    <p>{m.body}</p>
                    <time dateTime={m.created_at}>
                      {new Date(m.created_at).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                ))
              ) : (
                <p className="muted">Send the first message about this post.</p>
              )}
              <div ref={end} />
            </div>
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
            <form className="chat-input" onSubmit={send}>
              <input
                aria-label="Message"
                maxLength={2000}
                required
                placeholder="Write a message…"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              <button className="btn primary" disabled={busy || !body.trim()}>
                <Send size={16} />
                Send
              </button>
            </form>
          </section>
        ) : (
          <div className="chat-prompt">
            <MessageSquare size={32} />
            <Empty>
              {thread
                ? "This conversation is unavailable."
                : "Select a conversation to read its history."}
            </Empty>
          </div>
        )}
      </div>
    </>
  );
}
