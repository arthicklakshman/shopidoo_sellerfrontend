// Re-runs a page's loader when the socket pushes a matching notification.
// Listens to the socket directly (no layout change needed) and also to the
// 'live-refresh' window event the layouts dispatch. Bursts refresh once.
// Usage: useLiveRefresh(['new_order', 'quick_new_order'], load);
import { useEffect, useRef } from 'react';
import socket from '../services/socket';

export default function useLiveRefresh(types, onRefresh) {
  const latest = useRef(onRefresh);
  latest.current = onRefresh; // always call the newest loader (current page / tab / filters)
  useEffect(() => {
    let timer; let timer2;
    const handler = (data) => {
      const d = data && data.detail !== undefined ? data.detail : data; // socket payload or window event
      const type = d?.type;
      console.log('[live-refresh] received', type, '| page matches:', !(types && types.length && !types.includes(type)));
      if (types && types.length && !types.includes(type)) return;
      clearTimeout(timer);
      clearTimeout(timer2);
      timer = setTimeout(() => { if (latest.current) latest.current(true); }, 700);
      // second pass: catches orders still being saved when the first reload ran
      timer2 = setTimeout(() => { if (latest.current) latest.current(true); }, 3000);
    };
    console.log('[live-refresh] listening | socket connected:', socket && socket.connected);
    // Fallback: if the socket is silent/blocked, quietly re-check every 15s while the tab is visible
    const poll = setInterval(() => { if (!document.hidden && latest.current) latest.current(true); }, 15000);
    window.addEventListener('live-refresh', handler);
    try { socket.on('new_notification', handler); } catch (e) { /* socket unavailable */ }
    return () => {
      window.removeEventListener('live-refresh', handler);
      try { socket.off('new_notification', handler); } catch (e) { /* noop */ }
      clearTimeout(timer); clearTimeout(timer2); clearInterval(poll);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
