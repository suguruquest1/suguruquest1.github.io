// Ce que l'app iPhone fait en Swift, le site le fait ici : envoi direct des avis, attente sans réseau, jeu disponible hors ligne.
window.SITE = true; window.ENVOI_DIRECT = true;
{
  const TO = 'https://formcarry.com/s/k2gx3u8kO6s', KEY = 'suguru-avis-file', GAP = 16e3; // le service accepte un avis toutes les 15 s
  const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(m => m && m.id && m.f && typeof m.f === 'object') : []; } catch { return []; } };
  const write = l => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(-20))); } catch {} };
  const leaving = new Set(); let retrying = false;
  let why = '';
  async function send(m) {
    if (leaving.has(m.id)) return false; leaving.add(m.id); why = ''; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15e3);
    try {
      const r = await fetch(TO, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(m.f), signal: stop.signal });
      if (!r.ok) { why = 'HTTP ' + r.status; return false; } write(read().filter(x => x.id !== m.id)); return true;
    } catch (e) { why = stop.signal.aborted ? 'timeout 15 s' : String(e?.message || e).slice(0, 80); return false; } finally { clearTimeout(t); leaving.delete(m.id); }
  }
  // Le réseau marche-t-il ? On demande un petit fichier du site, sans passer par la copie gardée
  const alive = async () => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5e3); try { return (await fetch('manifest.webmanifest?' + Date.now(), { cache: 'no-store', signal: stop.signal })).ok; } catch { return false; } finally { clearTimeout(t); } };
  // L'avis est gardé avant le départ : une coupure ne le perd pas
  window.envoieAvis = async j => { let ok = false, w = ''; try { const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), f: JSON.parse(j) }; write([...read(), m]); ok = await send(m); w = why; if (!ok && w && !await alive()) w = ''; } catch (e) { w = String(e?.message || e).slice(0, 80); } window.avisParti?.(ok, w); };
  async function retry() {
    if (retrying || navigator.onLine === false) return; retrying = true;
    try { for (const [i, m] of read().entries()) { if (i) await new Promise(r => setTimeout(r, GAP)); if (read().some(x => x.id === m.id) && !await send(m)) break; } } finally { retrying = false; }
  }
  addEventListener('online', retry); addEventListener('visibilitychange', () => { if (!document.hidden) retry(); }); addEventListener('load', () => {
    retry(); navigator.storage?.persist?.().catch(() => {});
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
