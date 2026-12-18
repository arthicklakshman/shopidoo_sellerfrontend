import { useEffect, useRef } from 'react';
import socket from '../services/socket';

// Multiple events usually arrive together — a multi-item order fires one
// `order:created` per item, a bulk approval one `product:updated` per row — so
// collapse a burst into a single refetch instead of hammering the API.
const DEFAULT_DELAY = 400;

/**
 * Silently refetch a list when the server says its data moved.
 *
 * Attaches to the shared socket instance from services/socket.js — the same
 * connection the layout uses for notifications. It only adds and removes its
 * own listeners, so existing `new_notification` / `sidebar:notification:*`
 * handlers are never touched.
 *
 * `handler` is read from a ref on every fire rather than captured in the
 * effect, so the refetch always sees the CURRENT page, limit, search and status
 * filter. Re-subscribing whenever those change would be both wasteful and racy;
 * this way the socket subscription is set up once and still never acts on a
 * stale closure.
 *
 * @param {string|string[]} events  Socket event name(s) to listen for.
 * @param {Function} handler        Called (debounced) with the event payload.
 * @param {object}  [options]
 * @param {number}  [options.delay=400]   Debounce window in ms.
 * @param {boolean} [options.enabled=true] Set false to suspend listening.
 */
export default function useRealtimeList(events, handler, options = {}) {
  const { delay = DEFAULT_DELAY, enabled = true } = options;

  // Joined into a primitive so passing an inline array does not re-subscribe
  // on every render.
  const eventKey = (Array.isArray(events) ? events : [events])
    .filter(Boolean)
    .join(',');

  const handlerRef = useRef(handler);
  const timerRef = useRef(null);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled || !eventKey) return undefined;

    const names = eventKey.split(',');

    const schedule = (payload) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        handlerRef.current?.(payload);
      }, delay);
    };

    names.forEach((name) => socket.on(name, schedule));

    return () => {
      names.forEach((name) => socket.off(name, schedule));
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [eventKey, delay, enabled]);
}
