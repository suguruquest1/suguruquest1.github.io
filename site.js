// Ce que l'app iPhone fait en Swift, le site le fait ici : envoi direct des avis, attente sans réseau, jeu disponible hors ligne.
window.SITE = true; window.ENVOI_DIRECT = true;
{
  const TO = 'https://formcarry.com/s/k2gx3u8kO6s', KEY = 'suguru-avis-file', GAP = 16e3; // le service accepte un avis toutes les 15 s
  const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(m => m && m.id && m.f && typeof m.f === 'object') : []; } catch { return []; } };
  const write = l => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(-20))); } catch {} };
  const leaving = new Set(); let retrying = false;
  async function send(m) {
    if (leaving.has(m.id)) return false; leaving.add(m.id); const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15e3);
    try {
      const r = await fetch(TO, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(m.f), signal: stop.signal });
      if (!r.ok) return false; write(read().filter(x => x.id !== m.id)); return true;
    } catch { return false; } finally { clearTimeout(t); leaving.delete(m.id); }
  }
  // L'avis est gardé avant le départ : une coupure ne le perd pas
  window.envoieAvis = async j => { let ok = false; try { const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), f: JSON.parse(j) }; write([...read(), m]); ok = await send(m); } catch {} window.avisParti?.(ok); };
  async function retry() {
    if (retrying || navigator.onLine === false) return; retrying = true;
    try { for (const [i, m] of read().entries()) { if (i) await new Promise(r => setTimeout(r, GAP)); if (read().some(x => x.id === m.id) && !await send(m)) break; } } finally { retrying = false; }
  }
  addEventListener('online', retry); addEventListener('visibilitychange', () => { if (!document.hidden) retry(); }); addEventListener('load', () => {
    retry(); navigator.storage?.persist?.().catch(() => {});
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
