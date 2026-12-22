'use client';

import { useEffect } from 'react';

export default function RuntimeScripts({ scripts }) {
  useEffect(() => {
    let cancelled = false;
    const mounted = [];

    async function run() {
      for (const item of scripts) {
        if (cancelled) break;
        const script = document.createElement('script');
        if (item.src) {
          script.src = item.src;
          script.async = false;
          document.body.appendChild(script);
          mounted.push(script);
          await new Promise(resolve => {
            script.onload = resolve;
            script.onerror = resolve;
          });
        } else {
          script.textContent = item.code;
          document.body.appendChild(script);
          mounted.push(script);
        }
      }
      document.querySelectorAll('[data-legacy-onclick]').forEach(element => {
        const handler = event => {
          try { Function('event', element.dataset.legacyOnclick).call(element, event); } catch (error) { console.error(error); }
        };
        element.addEventListener('click', handler);
        mounted.push({ remove: () => element.removeEventListener('click', handler) });
      });
      if (!cancelled) document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
    }

    run();
    return () => {
      cancelled = true;
      mounted.forEach(node => node.remove());
    };
  }, [scripts]);

  return null;
}
