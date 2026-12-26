import { useCallback, useEffect, useRef, useState } from 'react';
import { getRealtime } from '../../../services/realtime';
import {
  fetchMentorshipMessages,
  sendMentorshipMessage,
  uploadMentorshipChatFile
} from '../mentorApi';

const POLL_MS = 3000;
const IDLE_POLL_MS = [6000, 10000];
const OVERLAP_MS = 10000;
const PAGE_SIZE = 50;
const MAX_BACKOFF_MS = 30000;
export const MENTOR_CHAT_MAX_LENGTH = 2000;

function safeErrorMessage(err, fallback) {
  if (err?.name === 'TypeError' || /failed to fetch/i.test(err?.message || '')) {
    return 'Could not reach the server. Check your connection.';
  }
  return err?.message || fallback;
}

function mergeById(prev, incoming) {
  const byId = new Map(prev.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => {
    const dt = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (dt !== 0) return dt;
    return String(a.id).localeCompare(String(b.id));
  });
}

function emptyThreadState(requestId, enabled) {
  return {
    requestId,
    messages: [],
    loading: Boolean(enabled && requestId),
    loadingOlder: false,
    error: '',
    hasMore: false,
    canSend: true,
    threadStatus: 'ACCEPTED',
    outbox: []
  };
}

export default function useMentorshipChat({ requestId, token, enabled = true, onRead }) {
  const [thread, setThread] = useState(() => emptyThreadState(requestId, enabled));

  const lastAtRef = useRef(null);
  const inFlightRef = useRef(false);
  const timerRef = useRef(null);
  const delayRef = useRef(POLL_MS);
  const idleStepRef = useRef(0);
  const hiddenRef = useRef(typeof document !== 'undefined' ? document.hidden : false);
  const onReadRef = useRef(onRead);
  const pollNowRef = useRef(null);

  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const activeThread = thread.requestId === requestId ? thread : emptyThreadState(requestId, enabled);

  const runFetchLatest = useCallback(
    async (initial) => {
      if (!requestId || !token || !enabled || inFlightRef.current) return { stop: false };
      inFlightRef.current = true;
      try {
        const after =
          !initial && lastAtRef.current
            ? new Date(Date.parse(lastAtRef.current) - OVERLAP_MS).toISOString()
            : undefined;
        const data = await fetchMentorshipMessages(token, requestId, { after, limit: PAGE_SIZE });
        const incoming = data.messages || [];

        setThread((prev) => {
          const base = prev.requestId === requestId ? prev : emptyThreadState(requestId, enabled);
          const nextMessages = mergeById(base.messages, incoming);
          if (nextMessages.length) {
            lastAtRef.current = nextMessages[nextMessages.length - 1].createdAt;
          }
          return {
            ...base,
            requestId,
            loading: false,
            error: '',
            messages: nextMessages,
            canSend: data.canSend !== false,
            threadStatus: data.status || base.threadStatus,
            hasMore: initial ? Boolean(data.hasMore) : base.hasMore
          };
        });

        delayRef.current = POLL_MS;
        if (!initial && incoming.length === 0) {
          idleStepRef.current = Math.min(idleStepRef.current + 1, IDLE_POLL_MS.length);
        } else {
          idleStepRef.current = 0;
        }

        if (data.markedRead) onReadRef.current?.();
        return { stop: false };
      } catch (err) {
        const terminal = err?.status === 401 || err?.status === 403 || err?.status === 404;
        const msg = safeErrorMessage(err, 'Could not load chat messages.');
        setThread((prev) => {
          const base = prev.requestId === requestId ? prev : emptyThreadState(requestId, enabled);
          return { ...base, requestId, loading: false, error: msg };
        });
        delayRef.current = Math.min(delayRef.current * 2, MAX_BACKOFF_MS);
        idleStepRef.current = 0;
        return { stop: terminal };
      } finally {
        inFlightRef.current = false;
      }
    },
    [requestId, token, enabled]
  );

  // Lifecycle & adaptive fallback polling (never calls setState synchronously inside effect body)
  useEffect(() => {
    clearTimeout(timerRef.current);
    lastAtRef.current = null;
    delayRef.current = POLL_MS;
    idleStepRef.current = 0;

    if (!requestId || !token || !enabled) {
      pollNowRef.current = null;
      return undefined;
    }

    let cancelled = false;
    const schedule = () => {
      clearTimeout(timerRef.current);
      if (cancelled || hiddenRef.current) return;
      const idleMs = idleStepRef.current > 0 ? IDLE_POLL_MS[idleStepRef.current - 1] : delayRef.current;
      timerRef.current = setTimeout(async () => {
        const { stop } = await runFetchLatest(false);
        if (!stop && !cancelled) schedule();
      }, idleMs);
    };

    pollNowRef.current = async () => {
      clearTimeout(timerRef.current);
      idleStepRef.current = 0;
      const { stop } = await runFetchLatest(false);
      if (!stop && !cancelled) schedule();
    };

    runFetchLatest(true).then(({ stop }) => {
      if (!stop && !cancelled) schedule();
    });

    const onVis = () => {
      hiddenRef.current = document.hidden;
      if (hiddenRef.current) {
        clearTimeout(timerRef.current);
      } else {
        pollNowRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      pollNowRef.current = null;
      clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [requestId, token, enabled, runFetchLatest]);

  // Realtime wakeup when Socket.IO pushes chat-changed
  useEffect(() => {
    if (!requestId || !token || !enabled) return undefined;
    const socket = getRealtime(token);
    if (!socket) return undefined;
    const onChanged = (payload) => {
      if (payload?.requestId === requestId) pollNowRef.current?.();
    };
    socket.on('mentorship:chat-changed', onChanged);
    return () => {
      socket.off('mentorship:chat-changed', onChanged);
    };
  }, [requestId, token, enabled]);

  const sendMessage = useCallback(
    async ({ text = '', file = null }) => {
      const cleanText = String(text || '').trim();
      if (!requestId || !token || !activeThread.canSend) return false;
      if (!cleanText && !file) return false;
      if (cleanText.length > MENTOR_CHAT_MAX_LENGTH) return false;

      const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry = {
        tempId,
        text: cleanText,
        file,
        fileName: file?.name || '',
        createdAt: new Date().toISOString(),
        sending: true,
        failed: false,
        errorMsg: ''
      };
      setThread((prev) => ({ ...prev, outbox: [...prev.outbox, entry] }));

      try {
        let fileUrl;
        if (file) {
          fileUrl = await uploadMentorshipChatFile(token, file);
        }
        const data = await sendMentorshipMessage(token, requestId, {
          text: cleanText || undefined,
          fileUrl: fileUrl || undefined
        });
        setThread((prev) => {
          const nextOutbox = prev.outbox.filter((item) => item.tempId !== tempId);
          const nextMessages = data.message ? mergeById(prev.messages, [data.message]) : prev.messages;
          if (nextMessages.length) {
            lastAtRef.current = nextMessages[nextMessages.length - 1].createdAt;
          }
          return { ...prev, outbox: nextOutbox, messages: nextMessages };
        });
        return true;
      } catch (err) {
        const msg = safeErrorMessage(err, 'Could not send message.');
        setThread((prev) => ({
          ...prev,
          outbox: prev.outbox.map((item) =>
            item.tempId === tempId ? { ...item, sending: false, failed: true, errorMsg: msg } : item
          )
        }));
        return false;
      }
    },
    [requestId, token, activeThread.canSend]
  );

  const retrySend = useCallback(
    async (tempId) => {
      const target = activeThread.outbox.find((item) => item.tempId === tempId);
      if (!target) return false;
      setThread((prev) => ({ ...prev, outbox: prev.outbox.filter((item) => item.tempId !== tempId) }));
      return sendMessage({ text: target.text, file: target.file });
    },
    [activeThread.outbox, sendMessage]
  );

  const discardFailed = useCallback((tempId) => {
    setThread((prev) => ({ ...prev, outbox: prev.outbox.filter((item) => item.tempId !== tempId) }));
  }, []);

  const loadOlder = useCallback(async () => {
    if (!requestId || !token || !activeThread.messages.length || activeThread.loadingOlder || !activeThread.hasMore) {
      return;
    }
    const oldestAt = activeThread.messages[0].createdAt;
    setThread((prev) => ({ ...prev, loadingOlder: true }));
    try {
      const data = await fetchMentorshipMessages(token, requestId, {
        before: oldestAt,
        limit: PAGE_SIZE
      });
      setThread((prev) => ({
        ...prev,
        loadingOlder: false,
        messages: mergeById(prev.messages, data.messages || []),
        hasMore: Boolean(data.hasMore)
      }));
    } catch (err) {
      const msg = safeErrorMessage(err, 'Could not load earlier messages.');
      setThread((prev) => ({ ...prev, loadingOlder: false, error: msg }));
    }
  }, [requestId, token, activeThread.messages, activeThread.loadingOlder, activeThread.hasMore]);

  return {
    messages: activeThread.messages,
    loading: activeThread.loading,
    loadingOlder: activeThread.loadingOlder,
    error: activeThread.error,
    hasMore: activeThread.hasMore,
    canSend: activeThread.canSend,
    threadStatus: activeThread.threadStatus,
    outbox: activeThread.outbox,
    messageMax: MENTOR_CHAT_MAX_LENGTH,
    sendMessage,
    retrySend,
    discardFailed,
    loadOlder,
    refresh: () => runFetchLatest(false)
  };
}
