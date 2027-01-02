"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { usePeriod } from "@/context/PeriodContext";
import { hasModulePermission } from "@/lib/rbac";
import { invalidateCache } from "@/lib/client-cache";
import type { DashboardTab, ToastCallback } from "@/types/dashboard";
import type {
  CopilotClientAction,
  CopilotPendingAction,
} from "@/lib/copilot-tools";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolTrace?: string[];
  model?: string;
  pendingAction?: CopilotPendingAction | null;
  actionStatus?: "pending" | "executing" | "executed" | "cancelled" | "failed";
  actionResultMessage?: string;
}

interface AiCopilotDrawerProps {
  activeTab: DashboardTab;
  onNavigateTab: (tab: DashboardTab) => void;
  userName: string;
  roleName: string;
  permissions?: string[];
  showToast: ToastCallback;
}

const STORAGE_KEY = "mygizi_copilot_chat_v1";

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-background/80 px-1 py-0.5 font-mono text-[11px] text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SimpleMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-xs leading-relaxed tabular-nums break-words">
      {lines.map((rawLine, i) => {
        const line = rawLine.trim();
        if (!line) return <div key={i} className="h-1" />;

        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="flex-1">
                {renderInlineMarkdown(line.replace(/^[-*•]\s+/, ""))}
              </span>
            </div>
          );
        }

        const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-1.5 pl-0.5">
              <span className="font-semibold text-primary shrink-0">
                {numMatch[1]}.
              </span>
              <span className="flex-1">{renderInlineMarkdown(numMatch[2])}</span>
            </div>
          );
        }

        if (/^#{1,3}\s+/.test(line)) {
          return (
            <p key={i} className="font-bold text-foreground pt-1">
              {renderInlineMarkdown(line.replace(/^#{1,3}\s+/, ""))}
            </p>
          );
        }

        return <p key={i}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export default function AiCopilotDrawer({
  activeTab,
  onNavigateTab,
  userName,
  roleName,
  permissions,
  showToast,
}: AiCopilotDrawerProps) {
  const { activePeriod, setActivePeriodId } = usePeriod();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Hydrate chat history from sessionStorage safely (React 19 ESLint safe)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatMessage[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages(parsed.slice(-20));
          }
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Persist messages to sessionStorage
  useEffect(() => {
    try {
      if (messages.length === 0) {
        sessionStorage.removeItem(STORAGE_KEY);
      } else {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-20)));
      }
    } catch {
      // ignore
    }
  }, [messages]);

  // Global keyboard shortcut: Ctrl+J / Cmd+J
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Auto-scroll & focus input when open/messages change
  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
      const t = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(t);
    }
  }, [open, messages, sending]);

  const applyClientActions = useCallback(
    (actions: CopilotClientAction[]) => {
      for (const act of actions) {
        if (act.type === "NAVIGATE_TAB") {
          onNavigateTab(act.tab);
          showToast(`Membuka menu ${act.label}`, "info");
        } else if (act.type === "SWITCH_PERIOD") {
          setActivePeriodId(act.periodId);
          showToast(`Periode aktif diubah ke ${act.periodName}`, "info");
        } else if (act.type === "REFRESH_CACHE") {
          for (const prefix of act.prefixes) {
            invalidateCache(prefix);
          }
        }
      }
    },
    [onNavigateTab, setActivePeriodId, showToast]
  );

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const content = (textOverride ?? input).trim();
      if (!content || sending) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      if (!textOverride) setInput("");
      setSending(true);

      try {
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
          2,
          "0"
        )}-${String(now.getDate()).padStart(2, "0")}`;

        const res = await fetch("/api/ai/copilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextHistory.slice(-12).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            activeTab,
            activePeriod: activePeriod
              ? {
                  id: activePeriod.id,
                  name: activePeriod.name,
                  start_date: activePeriod.start_date,
                  end_date: activePeriod.end_date,
                }
              : null,
            today,
          }),
        });

        const json = await res.json();
        if (!res.ok || json.status !== "success") {
          throw new Error(json.message || "AI Copilot gagal merespons.");
        }

        const data = json.data as {
          reply: string;
          clientActions?: CopilotClientAction[];
          pendingAction?: CopilotPendingAction | null;
          toolTrace?: string[];
          model?: string;
        };

        if (Array.isArray(data.clientActions) && data.clientActions.length > 0) {
          applyClientActions(data.clientActions);
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          toolTrace: data.toolTrace,
          model: data.model,
          pendingAction: data.pendingAction || null,
          actionStatus: data.pendingAction ? "pending" : undefined,
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err: unknown) {
        const errMsg =
          err instanceof Error ? err.message : "Terjadi kesalahan jaringan.";
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: `Maaf, terjadi kendala: ${errMsg}`,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [activePeriod, activeTab, applyClientActions, input, messages, sending]
  );

  const handleConfirmAction = async (msgId: string, token: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionStatus: "executing" } : m))
    );

    try {
      const res = await fetch("/api/ai/copilot/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        throw new Error(json.message || "Gagal mengeksekusi aksi.");
      }

      if (Array.isArray(json.data?.clientActions)) {
        applyClientActions(json.data.clientActions);
      }

      showToast(json.message || "Aksi berhasil dijalankan.", "success");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStatus: "executed",
                actionResultMessage: json.message,
              }
            : m
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengeksekusi aksi.";
      showToast(msg, "error");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, actionStatus: "failed", actionResultMessage: msg }
            : m
        )
      );
    }
  };

  const handleCancelAction = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actionStatus: "cancelled",
              actionResultMessage: "Aksi dibatalkan oleh pengguna.",
            }
          : m
      )
    );
  };

  // Dynamic RBAC-filtered Quick Prompts
  const quickPrompts: Array<{ label: string; prompt: string; icon: string }> = [];
  if (hasModulePermission(permissions, "keuangan", roleName)) {
    quickPrompts.push({
      label: "Ringkas Keuangan BPK",
      prompt: "Ringkas saldo BKU, Kas di Bank, Petty Cash, dan realisasi pengeluaran periode ini.",
      icon: "solar:wallet-money-linear",
    });
  }
  if (hasModulePermission(permissions, "penerima", roleName)) {
    quickPrompts.push({
      label: "Total Porsi Hari Ini",
      prompt: "Berapa total porsi penerima manfaat hari ini dan apakah ada unit yang libur?",
      icon: "solar:users-group-rounded-linear",
    });
  }
  if (hasModulePermission(permissions, "stok", roleName)) {
    quickPrompts.push({
      label: "Cek Stok Menipis",
      prompt: "Cek daftar bahan baku yang stoknya menipis atau habis saat ini.",
      icon: "solar:box-linear",
    });
  }
  if (hasModulePermission(permissions, "dashboard", roleName) && quickPrompts.length < 4) {
    quickPrompts.push({
      label: "Ringkasan Distribusi",
      prompt: "Berikan ringkasan laporan distribusi dan total porsi pada periode aktif.",
      icon: "solar:chart-square-linear",
    });
  }
  if (quickPrompts.length < 4) {
    quickPrompts.push({
      label: "Cek Hak Akses Saya",
      prompt: "Apa saja menu dan tugas yang bisa saya akses dengan peran akun saya?",
      icon: "solar:shield-user-linear",
    });
  }

  return (
    <>
      {/* Floating Copilot Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Buka MyGizi AI Copilot (Ctrl+J)"
          title="MyGizi AI Copilot (Ctrl+J)"
          className="print:hidden fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-white shadow-lg hover:bg-primaryemphasis transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <Icon
            icon="solar:stars-minimalistic-bold-duotone"
            width={18}
            height={18}
          />
          <span className="hidden sm:inline">AI Copilot</span>
        </button>
      )}

      {/* Slide-over Copilot Drawer */}
      {open && (
        <aside
          aria-label="MyGizi AI Copilot"
          className="print:hidden fixed top-0 right-0 z-50 flex h-dvh w-full sm:w-[420px] flex-col border-l border-border bg-card shadow-xl animate-ui-enter"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] bg-lightprimary text-primary">
                <Icon
                  icon="solar:stars-minimalistic-bold-duotone"
                  width={20}
                  height={20}
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-foreground truncate">
                  MyGizi AI Copilot
                </h2>
                <p className="text-[11px] text-muted-foreground truncate">
                  {roleName}
                  {activePeriod ? ` · ${activePeriod.name}` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Mulai percakapan baru"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <Icon icon="solar:restart-linear" width={17} height={17} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Tutup (Esc)"
                aria-label="Tutup AI Copilot"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <Icon icon="solar:close-circle-linear" width={19} height={19} />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-background/40"
          >
            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="rounded-[7px] border border-border bg-card p-4">
                  <p className="text-sm font-semibold text-foreground">
                    Halo, {userName}!
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                    Saya bisa membantu menganalisis data operasional, membuka menu
                    aplikasi, hingga menyiapkan pencatatan data sesuai hak akses
                    peran <strong className="text-foreground">{roleName}</strong>.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
                    Coba Perintah Cepat
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {quickPrompts.slice(0, 4).map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        onClick={() => sendMessage(qp.prompt)}
                        className="flex items-center gap-2.5 rounded-[7px] border border-border bg-card px-3 py-2.5 text-left text-xs font-medium text-foreground hover:border-primary/40 hover:bg-lightprimary/40 transition-all duration-150 active:scale-[0.98]"
                      >
                        <Icon
                          icon={qp.icon}
                          width={16}
                          height={16}
                          className="text-primary shrink-0"
                        />
                        <span className="flex-1 truncate">{qp.label}</span>
                        <Icon
                          icon="solar:arrow-right-linear"
                          width={14}
                          height={14}
                          className="text-muted-foreground shrink-0"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  {/* Tool Execution Trace Pills */}
                  {msg.role === "assistant" &&
                    msg.toolTrace &&
                    msg.toolTrace.length > 0 && (
                      <div className="flex flex-wrap gap-1 max-w-[92%]">
                        {msg.toolTrace.map((t, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded bg-lightprimary px-2 py-0.5 text-[11px] font-medium text-primary"
                          >
                            <Icon
                              icon="solar:check-circle-bold"
                              width={12}
                              height={12}
                            />
                            <span>{t}</span>
                          </span>
                        ))}
                      </div>
                    )}

                  {/* Chat Bubble */}
                  <div
                    className={`max-w-[92%] rounded-[10px] px-3.5 py-2.5 ${
                      msg.role === "user"
                        ? "bg-primary text-white rounded-br-sm"
                        : "border border-border bg-card text-foreground rounded-bl-sm"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    ) : (
                      <SimpleMarkdown content={msg.content} />
                    )}
                  </div>

                  {/* Human-in-the-Loop Pending Action Card */}
                  {msg.pendingAction && (
                    <div className="w-full max-w-[95%] rounded-[7px] border border-primary/30 bg-card p-3.5 shadow-sm">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1 rounded bg-lightwarning px-2 py-0.5 text-[11px] font-semibold text-warning">
                          <Icon
                            icon="solar:shield-check-linear"
                            width={13}
                            height={13}
                          />
                          <span>Konfirmasi · {msg.pendingAction.moduleLabel}</span>
                        </span>
                      </div>

                      <p className="text-xs font-bold text-foreground">
                        {msg.pendingAction.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {msg.pendingAction.summary}
                      </p>

                      <div className="mt-2.5 rounded-md border border-border bg-muted/40 p-2.5 space-y-1.5">
                        {msg.pendingAction.details.map((d, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-2 text-[11px]"
                          >
                            <span className="text-muted-foreground shrink-0">
                              {d.label}
                            </span>
                            <span className="font-semibold text-foreground text-right tabular-nums break-words">
                              {d.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {msg.actionStatus === "pending" && (
                        <div className="mt-3 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleCancelAction(msg.id)}
                            className="inline-flex h-9 items-center justify-center rounded-[7px] border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted transition-all duration-150 active:scale-[0.98]"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleConfirmAction(msg.id, msg.pendingAction!.token)
                            }
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[7px] bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primaryemphasis transition-all duration-150 active:scale-[0.98]"
                          >
                            <Icon
                              icon="solar:check-circle-linear"
                              width={15}
                              height={15}
                            />
                            <span>Setujui &amp; Jalankan</span>
                          </button>
                        </div>
                      )}

                      {msg.actionStatus === "executing" && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-primary font-medium">
                          <Icon
                            icon="solar:refresh-linear"
                            width={15}
                            height={15}
                            className="animate-spin"
                          />
                          <span>Menjalankan perintah...</span>
                        </div>
                      )}

                      {msg.actionStatus === "executed" && (
                        <div className="mt-3 flex items-start gap-1.5 rounded-md bg-lightsuccess px-2.5 py-2 text-[11px] font-medium text-success">
                          <Icon
                            icon="solar:check-circle-bold"
                            width={14}
                            height={14}
                            className="shrink-0 mt-0.5"
                          />
                          <span>
                            {msg.actionResultMessage || "Aksi berhasil dijalankan."}
                          </span>
                        </div>
                      )}

                      {msg.actionStatus === "cancelled" && (
                        <div className="mt-3 rounded-md bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">
                          Dibatalkan oleh pengguna.
                        </div>
                      )}

                      {msg.actionStatus === "failed" && (
                        <div className="mt-3 rounded-md bg-lighterror px-2.5 py-2 text-[11px] font-medium text-error">
                          {msg.actionResultMessage || "Gagal menjalankan aksi."}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 rounded-[10px] border border-border bg-card px-3.5 py-2.5 w-fit text-xs text-muted-foreground">
                <Icon
                  icon="solar:stars-minimalistic-linear"
                  width={16}
                  height={16}
                  className="text-primary animate-pulse"
                />
                <span>AI sedang menganalisis...</span>
              </div>
            )}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-border bg-card p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                disabled={sending}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="Tanya analisis atau beri perintah... (contoh: Buka keuangan)"
                className="flex-1 min-h-[40px] max-h-28 resize-none rounded-[7px] border border-border bg-background px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Kirim pesan"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] bg-primary text-white hover:bg-primaryemphasis disabled:opacity-50 transition-all duration-150 active:scale-[0.98]"
              >
                <Icon
                  icon={sending ? "solar:refresh-linear" : "solar:plain-bold"}
                  width={17}
                  height={17}
                  className={sending ? "animate-spin" : ""}
                />
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground flex items-center justify-between">
              <span>Shortcut Ctrl+J · Aksi ubah data wajib konfirmasi</span>
            </p>
          </form>
        </aside>
      )}
    </>
  );
}
