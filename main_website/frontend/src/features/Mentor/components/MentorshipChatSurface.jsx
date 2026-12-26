import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Calendar,
  FileText,
  Loader2,
  Lock,
  MessageSquare,
  Paperclip,
  RotateCw,
  Send,
  X
} from 'lucide-react';
import { fileNameOf, safeLink } from '../../Gigs/gigConstants';
import useMentorshipChat from '../hooks/useMentorshipChat';

const NEAR_BOTTOM_PX = 96;
const CHAT_ACCEPT = 'image/*,.pdf,.doc,.docx,.txt,.csv,.zip';
const IMAGE_URL_RE = /\.(png|jpe?g|gif|webp)(\?|$)/i;

const MENTORSHIP_CHAT_THEMES = {
  student: {
    backdrop: 'bg-[#0F172A]/40',
    panel: 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]',
    inlinePanel: 'bg-white border-[#E2E8F0] text-[#0F172A]',
    bodyBg: 'bg-[#F8FAFC]/65',
    header: 'bg-white border-[#E2E8F0]',
    avatar: 'bg-[#E8EEFF] text-[#0167F6] border-[#C7D8FF]',
    roleTag: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    bubbleMine: 'bg-[#0167F6] text-white',
    bubbleTheirs: 'bg-white border border-[#E2E8F0] text-[#0F172A] shadow-2xs',
    filePillMine: 'bg-white/15 hover:bg-white/25 text-white border-white/25',
    filePillTheirs: 'bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0167F6] border-[#CBD5E1]',
    primaryBtn: 'bg-[#0167F6] hover:bg-[#0052C8] text-white',
    jumpBtn: 'bg-[#0167F6] hover:bg-[#0052C8] text-white',
    focusRing: 'focus:ring-[#0167F6]/20 focus:border-[#0167F6]',
    composerBox: 'bg-white border-[#E2E8F0]',
    dayPill: 'bg-[#E2E8F0]/75 text-[#64748B]'
  },
  mentor: {
    backdrop: 'bg-black/45',
    panel: 'bg-white dark:bg-background border-[#E2E8F0] dark:border-outline-variant text-[#0F172A] dark:text-on-surface',
    inlinePanel: 'bg-white dark:bg-surface-container-lowest border-[#E2E8F0] dark:border-outline-variant text-[#0F172A] dark:text-on-surface',
    bodyBg: 'bg-white dark:bg-background',
    header: 'bg-white dark:bg-surface-container-lowest border-[#E2E8F0] dark:border-outline-variant',
    avatar: 'bg-[#E8EEFF] text-[#0167F6] border-[#C7D8FF]',
    roleTag: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    bubbleMine: 'bg-[#0167F6] text-white',
    bubbleTheirs: 'bg-[#F1F5F9] dark:bg-surface-container text-[#0F172A] dark:text-on-surface',
    filePillMine: 'bg-white/15 hover:bg-white/25 text-white border-white/25',
    filePillTheirs: 'bg-white hover:bg-[#EFF6FF] text-[#0167F6] border-[#CBD5E1]',
    primaryBtn: 'bg-[#0167F6] hover:bg-[#0052C8] text-white',
    jumpBtn: 'bg-[#0167F6] hover:bg-[#0052C8] text-white',
    focusRing: 'focus:ring-[#0167F6]/20 focus:border-[#0167F6]',
    composerBox: 'bg-white dark:bg-surface-container-lowest border-[#E2E8F0] dark:border-outline-variant',
    dayPill: 'bg-[#F1F5F9] text-[#64748B]'
  }
};

function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'M';
}

function dayKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso) {
  const d = new Date(iso);
  const now = new Date();
  if (dayKey(d) === dayKey(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeLabel(iso) {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function MessageAttachment({ url, mine, styles }) {
  const [imgFailed, setImgFailed] = useState(false);
  const safe = safeLink(url);
  if (!safe) return null;
  const showPreview = IMAGE_URL_RE.test(safe) && !imgFailed;

  return (
    <div className="space-y-1.5">
      {showPreview ? (
        <a href={safe} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-black/10">
          <img
            src={safe}
            alt={fileNameOf(safe)}
            onError={() => setImgFailed(true)}
            className="max-h-48 w-full object-cover"
          />
        </a>
      ) : null}
      <a
        href={safe}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors max-w-full ${
          mine ? styles.filePillMine : styles.filePillTheirs
        }`}
      >
        <FileText className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{fileNameOf(safe)}</span>
      </a>
    </div>
  );
}

function PendingBubble({ item, styles, onRetry, onDiscard }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] min-w-0 space-y-1 text-right">
        <div
          className={`inline-block max-w-full rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-sm text-left ${
            item.failed ? 'bg-red-50 border border-red-200 text-red-900' : `${styles.bubbleMine} opacity-75`
          }`}
        >
          {item.text ? <p className="whitespace-pre-wrap wrap-anywhere">{item.text}</p> : null}
          {item.fileName ? (
            <p className="text-xs opacity-90 flex items-center gap-1 mt-1">
              <Paperclip className="w-3 h-3 shrink-0" />
              <span className="truncate">{item.fileName}</span>
            </p>
          ) : null}
        </div>
        <div className="text-[11px] flex items-center justify-end gap-2">
          {item.sending ? (
            <span className="opacity-65">Sending…</span>
          ) : item.failed ? (
            <span className="text-red-600 inline-flex items-center gap-1.5">
              <span>{item.errorMsg || 'Not sent'}</span>
              <button type="button" onClick={() => onRetry(item.tempId)} className="font-semibold underline cursor-pointer inline-flex items-center gap-0.5">
                <RotateCw className="w-3 h-3" /> Retry
              </button>
              <button type="button" onClick={() => onDiscard(item.tempId)} className="opacity-80 hover:opacity-100 underline cursor-pointer">
                Remove
              </button>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Composer({ styles, onSend, messageMax, pillStyle }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const inputRef = useRef(null);

  const over = text.length > messageMax;
  const canSubmit = !busy && !over && (Boolean(text.trim()) || Boolean(file));

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setFileError('');
    try {
      const ok = await onSend({ text, file });
      if (ok) {
        setText('');
        setFile(null);
        if (inputRef.current) inputRef.current.style.height = 'auto';
      }
    } finally {
      setBusy(false);
    }
  };

  const onFilePick = (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    const isImg = /^image\//i.test(picked.type || '');
    const maxBytes = isImg ? 2 * 1024 * 1024 : 10 * 1024 * 1024;
    if (picked.size > maxBytes) {
      setFileError(isImg ? 'Images must be 2 MB or smaller.' : 'Files must be 10 MB or smaller.');
      return;
    }
    setFileError('');
    setFile(picked);
  };

  return (
    <div className={`border-t px-4 py-3 space-y-2 shrink-0 ${styles.composerBox}`}>
      {fileError ? (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{fileError}</span>
          <button type="button" onClick={() => setFileError('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      {file ? (
        <div className="inline-flex items-center gap-2 rounded-lg border border-black/10 bg-black/5 px-2.5 py-1 text-xs max-w-full">
          <Paperclip className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{file.name}</span>
          <button type="button" onClick={() => setFile(null)} className="opacity-70 hover:opacity-100 cursor-pointer" aria-label="Remove attachment">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      <div className="flex items-center gap-2.5">
        <input ref={fileRef} type="file" accept={CHAT_ACCEPT} onChange={onFilePick} className="hidden" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title="Attach image (<= 2 MB) or document (<= 10 MB)"
          aria-label="Attach file"
          className={`h-10 w-10 border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer shrink-0 transition-colors ${
            pillStyle ? 'rounded-full' : 'rounded-xl'
          }`}
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Write a message… (Enter to send)"
          className={`flex-1 min-h-10 max-h-32 resize-none border border-[#E2E8F0] dark:border-outline-variant ${
            pillStyle ? 'bg-[#F1F5F9]/75 dark:bg-background rounded-full' : 'bg-white dark:bg-background rounded-xl'
          } px-4 py-2 text-sm leading-snug focus:outline-none focus:ring-2 ${styles.focusRing}`}
        />

        <button
          type="button"
          onClick={submit}
          disabled={!canSubmit}
          aria-label="Send message"
          className={`h-10 px-5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0 transition-colors ${
            pillStyle ? 'rounded-full' : 'rounded-xl'
          } ${styles.primaryBtn}`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>Send</span>
        </button>
      </div>

      {text.length > messageMax - 300 ? (
        <div className={`text-[11px] text-right ${over ? 'text-red-600 font-semibold' : 'opacity-60'}`}>
          {text.length} / {messageMax}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Shared 1:1 Student-Mentor chat surface usable inline (Student Requests workspace)
 * or inside a slide-over drawer (Mentor Dashboard).
 */
export default function MentorshipChatSurface({
  request,
  token,
  currentUserId,
  theme = 'student',
  variant = 'inline',
  compactHeader = false,
  headerActions = null,
  onMessagesRead,
  onClose,
  className = ''
}) {
  const styles = MENTORSHIP_CHAT_THEMES[theme] || MENTORSHIP_CHAT_THEMES.student;
  const isInline = variant === 'inline';
  const isPanel = variant === 'panel';
  const pillStyle = isInline || isPanel;
  const scrollRef = useRef(null);
  const nearBottomRef = useRef(true);
  const prevTopIdRef = useRef(null);
  const prevTailIdRef = useRef(null);
  const restoreScrollRef = useRef(null);
  const [showJump, setShowJump] = useState(false);

  const peer = theme === 'mentor' ? request?.student : request?.mentor;
  const peerName = peer?.name || (theme === 'mentor' ? 'Student Mentee' : 'Mentor');
  const peerFirstName = peerName.split(' ')[0];
  const sessionFormat = request?.sessionFormat || peer?.sessionFormat || '1:1 Online';
  const subtitle =
    theme === 'mentor'
      ? [request?.topic ? `Topic: ${request.topic}` : '', peer?.educationSummary || ''].filter(Boolean).join(' · ')
      : [request?.topic ? `Topic: ${request.topic}` : '', sessionFormat].filter(Boolean).join(' · ');

  const {
    messages,
    loading,
    loadingOlder,
    error,
    hasMore,
    canSend,
    threadStatus,
    outbox,
    messageMax,
    sendMessage,
    retrySend,
    discardFailed,
    loadOlder
  } = useMentorshipChat({
    requestId: request?.id,
    token,
    enabled: Boolean(request?.id),
    onRead: onMessagesRead
  });

  // Preserve scroll position on loadOlder and auto-scroll on new messages when near bottom
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    if (restoreScrollRef.current !== null) {
      el.scrollTop = el.scrollHeight - restoreScrollRef.current;
      restoreScrollRef.current = null;
      prevTopIdRef.current = messages[0]?.id ?? null;
      return;
    }

    const tailId = messages[messages.length - 1]?.id ?? null;
    const tailChanged = tailId !== prevTailIdRef.current;
    const initialLoad = prevTailIdRef.current === null && tailId !== null;
    prevTopIdRef.current = messages[0]?.id ?? null;
    prevTailIdRef.current = tailId;

    if (initialLoad || (tailChanged && nearBottomRef.current) || outbox.length > 0) {
      el.scrollTop = el.scrollHeight;
    } else if (tailChanged && !nearBottomRef.current) {
      Promise.resolve().then(() => setShowJump(true));
    }
  }, [messages, outbox.length]);

  const isCompleted = threadStatus === 'COMPLETED' || request?.status === 'COMPLETED' || !canSend;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = dist <= NEAR_BOTTOM_PX;
    nearBottomRef.current = near;
    if (near && showJump) setShowJump(false);
  };

  const handleLoadOlder = () => {
    const el = scrollRef.current;
    if (el) restoreScrollRef.current = el.scrollHeight - el.scrollTop;
    loadOlder();
  };

  const jumpToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setShowJump(false);
  };

  const scheduleHref =
    theme === 'student' && peer?.email
      ? `mailto:${peer.email}?subject=${encodeURIComponent(`1:1 Mentorship Session — ${request?.topic || 'Mentorship'}`)}`
      : null;

  return (
    <div
      className={`flex flex-col ${
        isPanel
          ? `${styles.inlinePanel} border-0 rounded-none overflow-hidden`
          : isInline
            ? `${styles.inlinePanel} rounded-2xl border shadow-2xs overflow-hidden`
            : `${styles.panel} h-full`
      } ${className}`}
    >
      {/* Header */}
      <header className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${styles.header}`}>
        <div className="flex items-center gap-3 min-w-0">
          {!compactHeader ? (
            <div className="relative shrink-0">
              <div className={`w-10 h-10 rounded-full border font-bold text-xs flex items-center justify-center overflow-hidden ${styles.avatar}`}>
                {peer?.avatarUrl ? (
                  <img src={peer.avatarUrl} alt={peerName} className="w-full h-full object-cover" />
                ) : (
                  initialsOf(peerName)
                )}
              </div>
              {!isCompleted ? (
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              ) : null}
            </div>
          ) : null}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold truncate">{peerName}</h2>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${styles.roleTag}`}>
                {isCompleted ? 'Completed' : '1:1 Chat'}
              </span>
            </div>
            {subtitle ? <p className="text-xs opacity-70 truncate mt-0.5">{subtitle}</p> : null}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerActions}

          {scheduleHref && !isCompleted ? (
            <a
              href={scheduleHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#1D4ED8] transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Schedule 1:1</span>
            </a>
          ) : null}

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="w-9 h-9 rounded-xl border border-current/15 flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </header>

      {/* Scrollable Messages Pane */}
      <div className={`relative flex-1 min-h-0 flex flex-col ${styles.bodyBg}`}>
        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
          {hasMore ? (
            <div className="text-center pb-1">
              <button
                type="button"
                onClick={handleLoadOlder}
                disabled={loadingOlder}
                className="px-3 py-1 rounded-full border border-current/15 bg-white text-xs font-semibold opacity-85 hover:opacity-100 cursor-pointer disabled:opacity-50"
              >
                {loadingOlder ? 'Loading earlier…' : 'Load earlier messages'}
              </button>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 opacity-65 text-xs">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Loading conversation…</span>
            </div>
          ) : messages.length === 0 && outbox.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-2">
              <div className={`w-11 h-11 rounded-2xl border mx-auto flex items-center justify-center ${styles.avatar}`}>
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold">Start the mentorship conversation</p>
              <p className="text-xs opacity-70 max-w-xs mx-auto leading-relaxed">
                Share goals, schedule 1:1 sessions, or attach resumes and study resources directly with {peerFirstName}.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const mine = currentUserId && String(msg.senderUserId) === String(currentUserId);
              const prev = messages[idx - 1];
              const showDay = !prev || dayKey(prev.createdAt) !== dayKey(msg.createdAt);

              return (
                <React.Fragment key={msg.id}>
                  {showDay ? (
                    <div className="flex items-center justify-center my-2">
                      <span className={`px-3 py-0.5 rounded-full text-[11px] font-semibold ${styles.dayPill}`}>
                        {dayLabel(msg.createdAt)}
                      </span>
                    </div>
                  ) : null}

                  <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] min-w-0 space-y-1 ${mine ? 'items-end text-right' : 'items-start text-left'}`}>
                      <div
                        className={`inline-block max-w-full rounded-2xl px-4 py-2.5 text-sm leading-relaxed text-left space-y-2 ${
                          mine ? `${styles.bubbleMine} rounded-tr-sm` : `${styles.bubbleTheirs} rounded-tl-sm`
                        }`}
                      >
                        {msg.text ? <p className="whitespace-pre-wrap wrap-anywhere">{msg.text}</p> : null}
                        {msg.fileUrl ? <MessageAttachment url={msg.fileUrl} mine={mine} styles={styles} /> : null}
                      </div>
                      <div className={`text-[11px] text-[#64748B] px-1 flex items-center gap-1.5 ${mine ? 'justify-end' : 'justify-start'}`}>
                        <span>{mine ? 'You' : peerFirstName}</span>
                        <span>·</span>
                        <span>{timeLabel(msg.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}

          {outbox.map((item) => (
            <PendingBubble
              key={item.tempId}
              item={item}
              styles={styles}
              onRetry={retrySend}
              onDiscard={discardFailed}
            />
          ))}
        </div>

        {showJump ? (
          <button
            type="button"
            onClick={jumpToBottom}
            className={`absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-lg inline-flex items-center gap-1.5 cursor-pointer ${styles.jumpBtn}`}
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>New messages</span>
          </button>
        ) : null}
      </div>

      {/* Footer Composer or Read-Only Banner */}
      {isCompleted ? (
        <div className="px-5 py-3.5 border-t border-current/10 bg-black/[0.03] text-xs opacity-75 flex items-center gap-2 shrink-0">
          <Lock className="w-4 h-4 shrink-0" />
          <span>This mentorship is completed. Past messages and shared files remain visible in read-only mode.</span>
        </div>
      ) : (
        <Composer styles={styles} onSend={sendMessage} messageMax={messageMax} pillStyle={pillStyle} />
      )}
    </div>
  );
}
