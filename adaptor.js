// Pengganti layanan Claude untuk versi mandiri (GitHub Pages).
// Menyediakan: AI lewat kunci API milik pengguna, penyimpanan di perangkat, dan unduhan berkas.
// JANGAN menulis kunci API di berkas ini. Isi lewat tombol Pengaturan di aplikasi.
(() => {
  const API = 'https://api.anthropic.com/v1/messages';
  const MODEL = { 'claude-opus-5-6': 'Claude Opus 5.6 (paling teliti)', 'claude-sonnet-5-6': 'Claude Sonnet 5.6 (lebih hemat dan cepat)' };
  const P = {
    get: k => { try { return localStorage.getItem('rrp:' + k) || ''; } catch { return ''; } },
    set: (k, v) => { try { v ? localStorage.setItem('rrp:' + k, v) : localStorage.removeItem('rrp:' + k); return true; } catch { return false; } }
  };
  const model = () => (MODEL[P.get('model')] ? P.get('model') : 'claude-opus-5-6');
  window.RENUNGAN_LOKAL = true;

  // ---------- AI ----------
  const galat = (status, e) => {
    const m = e?.message || '';
    if (status === 401 || status === 403) return { ui: 'Kunci API ditolak. Periksa kembali di Pengaturan.' };
    if (status === 429) return { code: 'rate_limited' };
    if (/credit balance|billing/i.test(m)) return { ui: 'Saldo API Anda habis. Isi ulang di Claude Console.' };
    if (/web search/i.test(m)) return { ui: 'Pencarian web tidak aktif untuk akun API ini. Matikan di Pengaturan, lalu coba lagi.' };
    if (status >= 500) return { ui: 'Layanan AI sedang sibuk. Coba beberapa saat lagi.' };
    return { ui: 'Permintaan ditolak: ' + (m || 'kode ' + status) };
  };

  async function satu(messages, web, signal, onText) {
    let r;
    try {
      r = await fetch(API, {
        method: 'POST', signal,
        headers: {
          'content-type': 'application/json', 'x-api-key': P.get('kunci'),
          'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: model(), max_tokens: 32000, stream: true, messages,
          ...(web ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4 }] } : {})
        })
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw { ui: navigator.onLine ? 'Tidak bisa menghubungi layanan AI.' : 'Anda sedang offline. Bantuan AI membutuhkan internet.' };
    }
    if (!r.ok) throw galat(r.status, (await r.json().catch(() => ({}))).error);
    const blok = []; let stop = '', buf = '', arg = {};
    const baca = r.body.getReader(), dec = new TextDecoder();
    const olah = d => {
      if (d.type === 'content_block_start') { blok[d.index] = { ...d.content_block }; arg[d.index] = ''; }
      else if (d.type === 'content_block_delta') {
        const b = blok[d.index], x = d.delta;
        if (x.type === 'text_delta') { b.text = (b.text || '') + x.text; onText?.(blok); }
        else if (x.type === 'thinking_delta') b.thinking = (b.thinking || '') + x.thinking;
        else if (x.type === 'signature_delta') b.signature = (b.signature || '') + x.signature;
        else if (x.type === 'input_json_delta') arg[d.index] += x.partial_json;
        else if (x.type === 'citations_delta') (b.citations ||= []).push(x.citation);
      } else if (d.type === 'content_block_stop') {
        if (arg[d.index]) try { blok[d.index].input = JSON.parse(arg[d.index]); } catch {}
      } else if (d.type === 'message_delta') stop = d.delta?.stop_reason || stop;
      else if (d.type === 'error') throw galat(d.error?.type === 'overloaded_error' ? 529 : 500, d.error);
    };
    for (;;) {
      const { done, value } = await baca.read();
      buf += done ? '\n' : dec.decode(value, { stream: true });
      const baris = buf.split(/\r?\n/); buf = baris.pop();
      for (const l of baris) if (l.startsWith('data:')) { let d; try { d = JSON.parse(l.slice(5)); } catch { continue; } olah(d); }
      if (done) break;
    }
    if (!stop) throw { ui: 'Sambungan terputus sebelum jawaban selesai. Coba lagi.' };
    return { blok: blok.filter(Boolean), stop };
  }

  const teks = b => b.filter(x => x.type === 'text').map(x => x.text || '').join('');
  // Setelah pencarian web, jawaban akhir ada sesudah hasil pencarian yang terakhir.
  const akhir = b => { let i = b.length; while (i-- && b[i].type !== 'web_search_tool_result'); return teks(b.slice(i + 1)); };

  async function minta(input, o = {}) {
    if (!P.get('kunci')) { buka(); throw { ui: 'Masukkan kunci API Anda di Pengaturan untuk memakai bantuan AI.' }; }
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : [...input];
    let semua = [], h;
    for (let i = 0; i < 6; i++) {
      h = await satu(messages, o.webSearch, o.signal, o.onText && (b => o.onText({ text: teks([...semua, ...b.filter(Boolean)]) })));
      semua = semua.concat(h.blok);
      if (h.stop !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: h.blok });
    }
    if (h.stop === 'refusal') throw { ui: 'AI menolak permintaan ini.' };
    return { semua, truncated: h.stop === 'max_tokens' };
  }

  // Ambil objek JSON lengkap pertama, dengan menghormati tanda kutip.
  const ambilJSON = t => {
    for (let a = t.indexOf('{'); a >= 0; a = t.indexOf('{', a + 1)) {
      let n = 0, q = false;
      for (let i = a; i < t.length; i++) {
        const c = t[i];
        if (q) { if (c === '\\') i++; else if (c === '"') q = false; }
        else if (c === '"') q = true; else if (c === '{') n++;
        else if (c === '}' && !--n) { try { return JSON.parse(t.slice(a, i + 1)); } catch { break; } }
      }
    }
  };
  const sample = async (p, o) => { const h = await minta(p, o); return { text: akhir(h.semua) || teks(h.semua), truncated: h.truncated }; };
  sample.json = async (p, o) => {
    const h = await minta(p, { ...o, onText: undefined }), j = ambilJSON(akhir(h.semua)) || ambilJSON(teks(h.semua));
    if (!j) throw { ui: h.truncated ? 'Jawaban AI terpotong. Coba nats yang lebih pendek.' : 'Jawaban AI tidak terbaca. Coba lagi.' };
    return j;
  };
  sample.limits = async () => ({ webSearch: P.get('web') !== 'mati' });

  // ---------- penyimpanan (IndexedDB) ----------
  const bukaDB = new Promise((ok, no) => {
    const r = indexedDB.open('ruang-renungan', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('catatan');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, fn) => {
    const d = await bukaDB;
    return new Promise((ok, no) => { const t = d.transaction('catatan', mode), q = fn(t.objectStore('catatan')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
  };
  const db = {
    doc: p => { const k = p.split('/').pop(); return { set: v => tx('readwrite', s => s.put(v, k)), delete: () => tx('readwrite', s => s.delete(k)) }; },
    collection: () => ({ onSnapshot: (ok, no) => { tx('readonly', s => s.getAll()).then(a => ok({ docs: a.map(v => ({ data: () => v })), metadata: { fromCache: false } }), no); return () => {}; } })
  };
  const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } };
  window.claude = { use: async n => n === 'sample' ? sample : n === 'user' ? { id: async () => 'lokal' } : n === 'downloads' ? downloads : n === 'db' ? bukaDB.then(() => db, () => null) : null };
  navigator.storage?.persist?.().catch(() => {});

  // ---------- pengaturan & pemasangan ----------
  let pasang, dlg;
  const buka = () => { if (!dlg) return; isi(); if (!dlg.open) dlg.showModal(); };
  const $ = i => document.getElementById(i);
  const isi = () => { $('p-kunci').value = ''; $('p-kunci').placeholder = P.get('kunci') ? 'Tersimpan, berakhiran ' + P.get('kunci').slice(-4) : 'sk-ant-…'; $('p-model').value = model(); $('p-web').checked = P.get('web') !== 'mati'; $('p-hapus').hidden = !P.get('kunci'); $('p-st').textContent = ''; $('p-pasang').hidden = !pasang; };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); pasang = e; if (dlg) $('p-pasang').hidden = false; });
  addEventListener('DOMContentLoaded', () => {
    const gaya = document.createElement('style');
    gaya.textContent = '#atur{width:min(94vw,520px);border:0;border-radius:12px;padding:22px;background:var(--bg);color:var(--ink)}#atur::backdrop{background:#1a0b10cc}#atur label{display:block;font-weight:600;margin-top:16px}#atur small{display:block;font-weight:400;color:var(--mut);font-size:14px;margin:2px 0 6px}#atur .cb{display:flex;gap:10px;align-items:center}#atur .cb input{width:22px;min-height:22px;flex:none}#atur .row{margin-top:18px}#b-atur{border-color:#d98b97;color:#fff}';
    document.head.append(gaya);
    dlg = document.createElement('dialog'); dlg.id = 'atur'; dlg.setAttribute('aria-labelledby', 'p-jd');
    dlg.innerHTML = `<h2 id="p-jd">Pengaturan</h2>
      <label for="p-kunci">Kunci API Claude<small>Disimpan hanya di perangkat ini dan dikirim hanya ke Anthropic. Pakai kunci khusus dengan batas biaya, dan jangan isi di perangkat orang lain.</small></label>
      <input id="p-kunci" type="password" autocomplete="off" spellcheck="false">
      <label for="p-model">Model</label><select id="p-model">${Object.entries(MODEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <label class="cb"><input id="p-web" type="checkbox"> Cari di web saat menelusuri versi, latar, dan komentari</label><small>Ada biaya tambahan per pencarian.</small>
      <div class="row"><button id="p-simpan" class="p">Simpan</button><button id="p-uji">Uji kunci</button><button id="p-hapus">Hapus kunci</button><button id="p-tutup">Tutup</button></div>
      <p id="p-st" class="st" role="status" style="margin-top:12px"></p>
      <div class="row"><button id="p-pasang" class="p" hidden>Pasang aplikasi</button></div>
      <p class="st" style="margin-top:12px">Di iPhone: buka di Safari, ketuk Bagikan, lalu Tambah ke Layar Utama.</p>`;
    document.body.append(dlg);
    const b = document.createElement('button'); b.id = 'b-atur'; b.textContent = 'Pengaturan'; b.onclick = buka;
    const jd = document.querySelector('.top h1'), w = document.createElement('div'); w.className = 'row'; w.style.cssText = 'justify-content:space-between;flex:1 1 auto'; jd.before(w); w.append(jd, b);
    const simpan = () => { const k = $('p-kunci').value.trim(); if (k && !/^sk-ant-/.test(k)) { $('p-st').textContent = 'Kunci API Claude biasanya diawali sk-ant-. Periksa lagi.'; return false; } const ok = (!k || P.set('kunci', k)) && P.set('model', $('p-model').value); P.set('web', $('p-web').checked ? '' : 'mati'); isi(); $('p-st').textContent = ok ? 'Tersimpan.' : 'Perangkat ini menolak penyimpanan.'; return ok; };
    $('p-simpan').onclick = simpan;
    $('p-hapus').onclick = () => { P.set('kunci', ''); isi(); $('p-st').textContent = 'Kunci dihapus dari perangkat ini.'; };
    $('p-tutup').onclick = () => dlg.close();
    $('p-uji').onclick = async () => { if (!simpan()) return; if (!P.get('kunci')) { $('p-st').textContent = 'Isi kunci dulu.'; return; } $('p-st').textContent = 'Menguji…'; try { await sample('Jawab satu kata: siap'); $('p-st').textContent = 'Kunci berfungsi.'; } catch (e) { $('p-st').textContent = e.ui || (e.code === 'rate_limited' ? 'Kunci dikenali, tetapi batas pemakaian tercapai.' : 'Gagal menguji kunci.'); } };
    $('p-pasang').onclick = async () => { pasang?.prompt(); await pasang?.userChoice; pasang = null; $('p-pasang').hidden = true; };
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
