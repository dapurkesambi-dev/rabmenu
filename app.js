/* TakarRAB — rencana anggaran bahan SPPG dari takaran per porsi.
 * Prinsip dari TakarGizi: PM dibagi porsi besar & kecil, porsi kecil = sekian % porsi besar sesuai standar porsi
 * Juknis MBG 2026 (rata-rata tertimbang jumlah PM), toleransi ±10%, dan bisa diisi dari takaran per porsi ATAU dari total bahan.
 */
(function () {
  'use strict';
  const APP_VERSION = '1.0';
  const CREDIT = `TakarRAB v${APP_VERSION} · © 2026 anton_tubagus`;
  const KEY = 'takarrab-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const up = s => String(s || '').trim().toUpperCase();

  /* ---------- angka ---------- */
  function num(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    let s = String(v == null ? '' : v).trim().replace(/\s|rp/gi, '');
    if (!s) return NaN;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  }
  const ok = v => typeof v === 'number' && Number.isFinite(v);
  function fmt(v, d = 0) {
    if (!ok(v)) return '–';
    return v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  const trim0 = s => s.includes(',') ? s.replace(/0+$/, '').replace(/,$/, '') : s;
  const fmtA = v => !ok(v) ? '–' : v === 0 ? '0' : trim0(fmt(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : Math.min(6, 1 - Math.floor(Math.log10(Math.abs(v))))));
  const fmtQ = v => !ok(v) ? '–' : trim0(fmt(v, 2));
  const rp = v => ok(v) ? 'Rp' + fmt(Math.round(v)) : '–';
  const inVal = (v, d = 4) => ok(v) ? String(+v.toFixed(d)).replace('.', ',') : '';
  const tDec = r => r.dasar === 'gram' ? 1 : r.dasar === 'pcs' ? 2 : 4;
  const hargaTxt = v => ok(num(v)) ? fmt(num(v)) : String(v || '');

  /* ---------- satuan ---------- */
  const SATUAN = ['Kg', 'Gram', 'Ons', 'Liter', 'Pcs', 'Tusuk', 'Butir', 'Biji', 'Ekor', 'Buah', 'Pax', 'Papan', 'Dus', 'Kranjang', 'Botol', 'Renceng', 'Ball', 'Ikat', 'Sachet', 'Karung', 'Bungkus'];
  const FIX_G = { KG: 1000, GRAM: 1, GR: 1, G: 1, ONS: 100 };
  const PCS_LIKE = /^(PCS|TUSUK|BUTIR|BIJI|EKOR|BUAH|POTONG|PTG)$/;
  function units(r) {
    const s = up(r.sat);
    const g0 = FIX_G[s] || (num(r.isiG) > 0 ? num(r.isiG) : (s === 'LITER' ? 1000 : null));
    const p0 = PCS_LIKE.test(s) ? 1 : (num(r.isiP) > 0 ? num(r.isiP) : null);
    const w = num(r.brtP) > 0 ? num(r.brtP) : null;
    const g = g0 || (p0 && w ? p0 * w : null);
    const p = p0 || (g0 && w ? g0 / w : null);
    return { g, p, w, fixG: !!FIX_G[s], fixP: PCS_LIKE.test(s) };
  }
  const per = (r, dasar) => { const u = units(r); return dasar === 'gram' ? u.g : dasar === 'pcs' ? u.p : 1; };
  const dasarLabel = (r, d) => d === 'gram' ? 'g' : d === 'pcs' ? 'pcs' : (r.sat || 'satuan').toLowerCase();
  function dasarDefault(r) {
    const u = units(r);
    if (u.fixP || (u.p && !u.fixG && num(r.isiP) > 0)) return 'pcs';
    if (u.g) return 'gram';
    if (u.p) return 'pcs';
    return 'satuan';
  }

  /* ---------- standar porsi Juknis ---------- */
  const KEL = [['karbo', 'Sumber karbohidrat'], ['hewani', 'Protein hewani'], ['nabati', 'Protein nabati'], ['sayur', 'Sayur'], ['buah', 'Buah'], ['lemak', 'Sumber lemak'], ['susu', 'Susu']];
  const KEL_LABEL = Object.fromEntries(KEL);
  const kelDari = label => (KEL.find(([, l]) => l.toLowerCase() === String(label || '').trim().toLowerCase()) || [null])[0];
  const STD = (window.STD_PORSI || []).map(r => ({
    kel: kelDari(r[0]), nama: r[1], keys: String(r[2]).toUpperCase().split('|'), g: r.slice(3, 10).map(v => +v || 0), sp1: +r[10] || 0,
  })).filter(x => x.kel);
  const SP_FALLBACK = { karbo: 50, hewani: 40, nabati: 50, sayur: 100, buah: 100, lemak: 5, susu: 200 };
  const spRow = kel => STD.find(x => x.kel === kel && x.keys[0] === 'SP');
  function stdMatch(nama) {
    const words = up(nama).split(/[^A-Z0-9]+/).filter(Boolean);
    return STD.find(x => x.keys[0] !== 'SP' && x.keys.some(k => k.split(/\s+/).every(w => words.includes(w)))) || null;
  }
  // kolom standar: 0 Bumil/Busui, 1 Balita, 2 TK/PAUD, 3 SD 1-3, 4 SD 4-6, 5 SMP, 6 SMA/pendidik
  function stdCols(nama, porsi) {
    const n = up(nama);
    if (/HAMIL|MENYUSUI|BUMIL|BUSUI/.test(n)) return [0];
    if (/GURU|PENDIDIK|TENDIK|KADER/.test(n)) return [6];
    if (/BALITA/.test(n)) return [1];
    if (/\bTK\b|PAUD|\bRA\b|KB\b/.test(n)) return [2];
    if (/1\s*-\s*3/.test(n)) return [3];
    if (/4\s*-\s*6/.test(n)) return [4];
    if (/SMP|MTS/.test(n)) return [5];
    if (/SMA|SMK|\bMA\b/.test(n)) return [6];
    return porsi === 'kecil' ? [1, 2, 3] : [4, 5, 6]; // PM gabungan: rata-rata kelompok usia porsi itu
  }
  // gram standar satu bahan untuk porsi g (rata-rata tertimbang PM)
  function stdGram(r, pmList, g) {
    const m = r.kel && r.kel !== 'auto' ? null : stdMatch(r.nama);
    const kel = r.kel && r.kel !== 'auto' ? (r.kel === 'none' ? null : r.kel) : (m && m.kel);
    if (!kel) return null;
    let row = m, mult = 1;
    if (!row) { row = spRow(kel); mult = SP_FALLBACK[kel]; }
    if (!row) return null;
    const ks = pmList.filter(s => s.porsi === g && num(s.jumlah) > 0);
    const W = ks.reduce((a, s) => a + num(s.jumlah), 0);
    if (!W) return null;
    const v = ks.reduce((a, s) => { const c = stdCols(s.nama, g); return a + num(s.jumlah) * c.reduce((t, i) => t + (row.g[i] || 0), 0) / c.length; }, 0) / W * mult;
    return v > 0 ? { gram: v, kel, ref: m ? m.nama : `${KEL_LABEL[kel]} (satuan penukar ${SP_FALLBACK[kel]} g)` } : null;
  }

  /* ---------- state ---------- */
  const SASARAN_BAKU = [
    ['SMA', 'besar'], ['SMP', 'besar'], ['SD KELAS 4-6', 'besar'], ['BUMIL', 'besar'], ['GURU SD & SMA Sederajat', 'besar'], ['BUSUI', 'besar'],
    ['SD KELAS 1-3', 'kecil'], ['TK/PAUD/RA', 'kecil'], ['BALITA', 'kecil'], ['GURU TK Sederajat', 'kecil'],
  ];
  const HARI = ['SENIN', 'SELASA', 'RABU', 'KAMIS', "JUM'AT", 'SABTU', 'MINGGU'];
  const BULAN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  function isoLocal(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function judulHari(day) {
    if (!day.tanggal) return day.nama || 'HARI';
    const d = new Date(day.tanggal + 'T00:00:00');
    return `${HARI[(d.getDay() + 6) % 7]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  }
  const hariPendek = day => { if (!day.tanggal) return day.nama || 'Hari'; const d = new Date(day.tanggal + 'T00:00:00'); return `${HARI[(d.getDay() + 6) % 7].replace("JUM'AT", 'JUMAT').slice(0, 3)} ${d.getDate()}/${d.getMonth() + 1}`; };

  const blankRow = (kat = 'bahan') => ({ id: uid(), kat, nama: '', sat: 'Kg', harga: '', spek: '', ket: '', isiG: '', isiP: '', brtP: '', bdd: '', dasar: 'gram', dasarSet: false, tB: null, tK: null, kAuto: true, qB: null, pB: null, ikut: true, step: 1, buf: '', kel: 'auto' });
  const ttdBaku = () => [{ jabatan: 'Kepala SPPG', nama: '' }, { jabatan: 'Ahli Gizi', nama: '' }, { jabatan: 'Chef', nama: '' }, { jabatan: 'Staff Akuntan', nama: '' }];
  function nextMonday() { const d = new Date(); const k = (8 - d.getDay()) % 7 || 7; d.setDate(d.getDate() + (d.getDay() === 1 ? 0 : k)); return d; }
  function hariMinggu(start) {
    return [0, 1, 2, 3, 4].map(i => { const d = new Date(start); d.setDate(d.getDate() + i); return { id: uid(), tanggal: isoLocal(d), menu: '', pmSendiri: false, pm: [], bahan: [] }; });
  }
  function kosong() {
    const days = hariMinggu(nextMonday());
    return {
      v: 1, periode: '', kota: '', kop: ['BADAN GIZI NASIONAL', 'SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)', ''],
      tarif: { besar: 10000, kecil: 8000 },
      pm: SASARAN_BAKU.map(([nama, porsi]) => ({ id: uid(), nama, porsi, jumlah: '' })),
      hari: days, aktif: days[0].id, ttd: ttdBaku(),
      harga: (window.RAB_HARGA || []).map(([nama, harga]) => ({ nama, harga, sat: '', isiG: '', isiP: '', brtP: '', bdd: '' })),
    };
  }
  // contoh: RAB 30 Nov – 4 Des 2026 (PM diperkirakan dari pagu Rp27.044.000 dan 2.930 porsi)
  function contoh() {
    const s = kosong();
    s.periode = '30 NOVEMBER - 4 DESEMBER 2026'; s.kota = 'Indramayu';
    s.kop = ['BADAN GIZI NASIONAL', 'SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)', 'DAPUR KESAMBI · KABUPATEN INDRAMAYU'];
    s.pm = [{ id: uid(), nama: 'PM PORSI BESAR (GABUNGAN)', porsi: 'besar', jumlah: '1802' }, { id: uid(), nama: 'PM PORSI KECIL (GABUNGAN)', porsi: 'kecil', jumlah: '1128' }];
    s.ttd = [{ jabatan: 'Kepala SPPG', nama: 'Anton Tubagus' }, { jabatan: 'Ahli Gizi', nama: 'Sobirin' }, { jabatan: 'Chef', nama: 'Joko Arifin' }, { jabatan: 'Staff Akuntan', nama: 'Elian Bikriy Labique' }];
    const start = new Date('2026-11-30T00:00:00');
    s.hari = (window.RAB_CONTOH || []).map((d, i) => {
      const dt = new Date(start); dt.setDate(dt.getDate() + i);
      const day = { id: uid(), tanggal: isoLocal(dt), menu: '', pmSendiri: false, pm: [], bahan: [] };
      d.items.forEach(([kat, nama, qty, sat, harga, spek]) => {
        const r = Object.assign(blankRow(kat), { nama, sat: satNorm(sat), harga: String(harga), spek });
        isiDariHarga(r, s);
        r.dasar = dasarDefault(r);
        day.bahan.push(r);
        setQty(r, qty, day, s);
      });
      return day;
    });
    s.aktif = s.hari[0].id;
    return s;
  }
  const satNorm = s => { const u = up(s); return SATUAN.find(x => up(x) === u) || (u === 'KRANJANG' || u === 'KERANJANG' ? 'Kranjang' : String(s || '').trim()); };

  let state;
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1 && Array.isArray(s.hari) && s.hari.length) return s; } } catch (e) { /* abaikan */ }
    return contoh();
  }
  let saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(saveNow, 250);
    $('#saveState').textContent = 'Menyimpan…';
  }
  function saveNow() {
    clearTimeout(saveT);
    try { localStorage.setItem(KEY, JSON.stringify(state)); $('#saveState').textContent = 'Tersimpan di perangkat ini'; }
    catch (e) { $('#saveState').textContent = 'Gagal menyimpan (penyimpanan browser diblokir)'; }
  }
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  /* ---------- hitung ---------- */
  const dayById = id => state.hari.find(d => d.id === id) || state.hari[0];
  const pmList = (day, s = state) => (day && day.pmSendiri ? day.pm : s.pm);
  function pmOf(day, s = state) {
    const o = { besar: 0, kecil: 0 };
    pmList(day, s).forEach(x => { const n = num(x.jumlah); if (n > 0) o[x.porsi === 'kecil' ? 'kecil' : 'besar'] += n; });
    o.total = o.besar + o.kecil;
    return o;
  }
  const pagu = (pm, s = state) => pm.besar * (num(s.tarif.besar) || 0) + pm.kecil * (num(s.tarif.kecil) || 0);
  function rasio(r, day, s = state) {
    const L = pmList(day, s);
    const b = stdGram(r, L, 'besar'), k = stdGram(r, L, 'kecil');
    if (b && k && b.gram > 0) return { r: k.gram / b.gram, dasar: `standar porsi Juknis (${b.ref})` };
    if (r.dasar === 'pcs') return { r: 1, dasar: '1 pcs per PM di kedua porsi' };
    const tb = num(s.tarif.besar), tk = num(s.tarif.kecil);
    return { r: tb > 0 && tk > 0 ? tk / tb : 0.8, dasar: 'perbandingan anggaran porsi kecil : porsi besar' };
  }
  const buf = r => (num(r.buf) || 0) / 100;
  function bulatAtas(x, step) {
    const st = num(step);
    if (!(st > 0)) return x;
    return Math.ceil(x / st - 1e-7) * st;
  }
  // isi dari kuantitas total → takaran per porsi (dipakai saat qty diketik/diimpor)
  function setQty(r, q, day, s = state) {
    const pm = pmOf(day, s), p = per(r, r.dasar), Q = num(q);
    r.qB = ok(Q) ? Q : null; r.pB = { b: pm.besar, k: pm.kecil };
    if (!ok(Q) || !p) { r.tB = null; r.tK = null; return; }
    const ratio = r.tB > 0 && ok(r.tK) && !r.kAuto ? r.tK / r.tB : rasio(r, day, s).r;
    const den = pm.besar + ratio * pm.kecil;
    r.tB = den ? Q * p / (1 + buf(r)) / den : null;
    r.tK = r.tB == null ? null : r.tB * ratio;
  }
  // isi dari takaran per porsi → kuantitas total (dibulatkan ke atas)
  function anchorFromTakaran(r, day) {
    const pm = pmOf(day), p = per(r, r.dasar);
    r.pB = { b: pm.besar, k: pm.kecil };
    r.qB = ok(r.tB) && p ? bulatAtas(((r.tB || 0) * pm.besar + (r.tK || 0) * pm.kecil) * (1 + buf(r)) / p, r.step) : null;
  }
  function calcRow(r, day) {
    const pm = pmOf(day), u = units(r), p = per(r, r.dasar);
    const same = r.pB && r.pB.b === pm.besar && r.pB.k === pm.kecil;
    let qty = null, tB = r.tB, tK = r.tK;
    if (r.qB != null && (same || !r.ikut)) {
      qty = r.qB;
      if (!same && p) { // qty tetap, PM berubah → takaran per porsi menyesuaikan
        const ratio = r.tB > 0 && ok(r.tK) ? r.tK / r.tB : rasio(r, day).r;
        const den = pm.besar + ratio * pm.kecil;
        tB = den ? qty * p / (1 + buf(r)) / den : null; tK = tB == null ? null : tB * ratio;
      }
    } else if (ok(tB) && p) {
      qty = bulatAtas((tB * pm.besar + (tK || 0) * pm.kecil) * (1 + buf(r)) / p, r.step);
    }
    const harga = num(r.harga);
    const total = ok(qty) && ok(harga) ? qty * harga : null;
    const toG = t => ok(t) && u.g && p ? t * u.g / p : null;
    const toP = t => ok(t) && u.p && p ? t * u.p / p : null;
    const gB = toG(tB), gK = toG(tK);
    const wB = ok(tB) ? tB * pm.besar : 0, wK = ok(tK) ? tK * pm.kecil : 0;
    const shB = wB + wK > 0 ? wB / (wB + wK) : (pm.total ? pm.besar / pm.total : 0);
    const bdd = num(r.bdd) > 0 ? num(r.bdd) / 100 : 1;
    return {
      qty, tB, tK, gB, gK, pB: toP(tB), pK: toP(tK), total, u, harga,
      hPcs: ok(harga) && u.p ? harga / u.p : null, hKg: ok(harga) && u.g ? harga / u.g * 1000 : null,
      rpB: total != null && pm.besar ? total * shB / pm.besar : null,
      rpK: total != null && pm.kecil ? total * (1 - shB) / pm.kecil : null,
      bersihB: gB == null ? null : gB * bdd, bersihK: gK == null ? null : gK * bdd,
      berubah: !same && r.qB != null,
    };
  }
  function calcDay(day) {
    const pm = pmOf(day), rows = day.bahan.map(r => ({ r, c: calcRow(r, day) }));
    const total = rows.reduce((a, x) => a + (x.c.total || 0), 0);
    const rpB = rows.reduce((a, x) => a + (x.c.rpB || 0), 0), rpK = rows.reduce((a, x) => a + (x.c.rpK || 0), 0);
    const P = pagu(pm);
    const tanpaHarga = rows.filter(x => x.r.nama && !ok(x.c.harga)).length;
    const tanpaQty = rows.filter(x => x.r.nama && !ok(x.c.qty)).length;
    // cek standar porsi per kelompok pangan (jumlah bagian standar tiap bahan)
    const L = pmList(day), kel = {};
    rows.forEach(({ r, c }) => {
      if (r.kat !== 'bahan' || !r.nama) return;
      ['besar', 'kecil'].forEach(g => {
        const st = stdGram(r, L, g);
        if (!st) return;
        const k = (kel[st.kel] = kel[st.kel] || { besar: { pct: 0, items: [], kurangData: false }, kecil: { pct: 0, items: [], kurangData: false } })[g];
        const v = g === 'besar' ? c.bersihB : c.bersihK;
        if (v == null) { k.kurangData = true; k.items.push({ nama: r.nama, pct: null, st }); return; }
        const pct = v / st.gram * 100; k.pct += pct; k.items.push({ nama: r.nama, pct, gram: v, st });
      });
    });
    return { pm, rows, total, pagu: P, sisa: P - total, rpB, rpK, tanpaHarga, tanpaQty, kel };
  }
  const statusPct = p => p == null ? 'na' : p < 90 ? 'low' : p > 110 ? 'high' : 'ok';
  const STATUS_TXT = { ok: 'Sesuai', low: 'Kurang', high: 'Lebih', na: 'Data belum lengkap' };

  /* ---------- daftar harga ---------- */
  const findHarga = (nama, s = state) => s.harga.find(h => up(h.nama) === up(nama)) || null;
  function isiDariHarga(r, s = state) {
    const h = findHarga(r.nama, s);
    if (!h) return false;
    if (!(num(r.harga) > 0) && num(h.harga) > 0) r.harga = String(h.harga);
    if (h.sat && !r.qB) r.sat = h.sat;
    ['isiG', 'isiP', 'brtP', 'bdd'].forEach(k => { if (!(num(r[k]) > 0) && num(h[k]) > 0) r[k] = String(h[k]); });
    return true;
  }
  function simpanKeHarga(r) {
    if (!r.nama.trim()) return;
    let h = findHarga(r.nama);
    if (!h) { h = { nama: up(r.nama), harga: '', sat: '', isiG: '', isiP: '', brtP: '', bdd: '' }; state.harga.push(h); }
    if (num(r.harga) > 0) h.harga = num(r.harga);
    h.sat = r.sat;
    ['isiG', 'isiP', 'brtP', 'bdd'].forEach(k => { h[k] = num(r[k]) > 0 ? num(r[k]) : ''; });
  }

  /* ---------- UI: ikon (gaya garis, seperti Aplikasi Dapur) ---------- */
  const IC = {
    sum: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    user: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5M16 6.5a3 3 0 0 1 0 5.8M18 14.5c1.4.7 2.3 2.4 2.6 4.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    up: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
    xls: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9.5 11.5l5 6M14.5 11.5l-5 6"/>',
    box: '<path d="M3 7h18v4H3zM5 11v9h14v-9M10 15h4"/>',
    trash: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>',
    dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  };
  const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

  /* ---------- UI: identitas & PM ---------- */
  function bindField(sel, get, set, opts = {}) {
    const el = $(sel);
    el.value = get() == null ? '' : get();
    el.addEventListener('input', () => {
      if (opts.caps) { const p = el.selectionStart; el.value = el.value.toUpperCase(); try { el.setSelectionRange(p, p); } catch (e) { /* */ } }
      set(el.value); save(); renderSummary();
    });
  }
  const pmSum = list => list.reduce((o, x) => { const n = num(x.jumlah); if (n > 0) o[x.porsi === 'kecil' ? 'kecil' : 'besar'] += n; return o; }, { besar: 0, kecil: 0 });
  function pmTable(list) {
    const pm = pmSum(list);
    return `<table class="lembar pm-tbl"><thead><tr><th class="c-no">No</th><th>Sasaran</th><th class="c-porsi">Porsi</th><th class="c-pm">Jumlah PM</th><th class="c-aksi"></th></tr></thead><tbody>
      ${list.map((x, i) => `<tr class="pm-row" data-id="${x.id}">
        <td class="c-no">${i + 1}</td>
        <td><input type="text" class="caps" data-k="nama" value="${esc(x.nama)}" placeholder="Nama sasaran" aria-label="Nama sasaran"></td>
        <td class="c-porsi"><select data-k="porsi" aria-label="Porsi"><option value="besar"${x.porsi !== 'kecil' ? ' selected' : ''}>Besar</option><option value="kecil"${x.porsi === 'kecil' ? ' selected' : ''}>Kecil</option></select></td>
        <td class="c-pm angka-sel"><input class="num" inputmode="numeric" data-k="jumlah" value="${esc(x.jumlah)}" placeholder="0" aria-label="Jumlah PM"></td>
        <td class="c-aksi"><button class="ikon-btn" data-k="del" type="button" aria-label="Hapus sasaran">${ic('trash')}</button></td>
      </tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="5"><div class="tf"><button class="tambah-baris" data-k="add" type="button">${ic('plus')} Tambah sasaran</button>
        <span class="pm-sum"><b data-sum="b">${fmt(pm.besar)}</b> porsi besar · <b data-sum="k">${fmt(pm.kecil)}</b> porsi kecil · <b data-sum="t">${fmt(pm.besar + pm.kecil)}</b> PM</span></div></td></tr></tfoot></table>`;
  }
  function bindPm(host, getList) {
    host.addEventListener('input', e => {
      const row = e.target.closest('.pm-row'); if (!row) return;
      const x = getList().find(p => p.id === row.dataset.id); const k = e.target.dataset.k;
      if (!x || !k) return;
      if (k === 'nama') { const p = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); try { e.target.setSelectionRange(p, p); } catch (er) { /* */ } }
      x[k] = e.target.value; save(); refreshPmSums(host, getList());
      if (k === 'jumlah') { refreshRowsSoft(); renderSummary(); renderPagu(); }
    });
    host.addEventListener('change', e => { if (e.target.dataset.k === 'porsi') { const x = getList().find(p => p.id === e.target.closest('.pm-row').dataset.id); x.porsi = e.target.value; save(); refreshPmSums(host, getList()); renderDay(); renderSummary(); renderPagu(); } });
    host.addEventListener('click', e => {
      const b = e.target.closest('[data-k]'); if (!b || !['add', 'del'].includes(b.dataset.k)) return;
      if (b.dataset.k === 'add') { getList().push({ id: uid(), nama: '', porsi: 'besar', jumlah: '' }); save(); renderPmHosts(); }
      if (b.dataset.k === 'del') { const id = b.closest('.pm-row').dataset.id; const L = getList(); const i = L.findIndex(p => p.id === id); if (i >= 0) L.splice(i, 1); save(); renderPmHosts(); renderDay(); renderSummary(); renderPagu(); }
    });
  }
  function refreshPmSums(host, list) {
    const pm = pmSum(list), f = $('.pm-sum', host); if (!f) return;
    $('[data-sum="b"]', f).textContent = fmt(pm.besar); $('[data-sum="k"]', f).textContent = fmt(pm.kecil); $('[data-sum="t"]', f).textContent = fmt(pm.besar + pm.kecil);
  }
  function renderPmHosts() {
    $('#pmWeek').innerHTML = pmTable(state.pm);
    const d = dayById(state.aktif), h = $('#pmDay');
    if (h) h.innerHTML = d.pmSendiri ? pmTable(d.pm) : '';
  }
  function renderPagu() {
    const pm = pmOf(null);
    $('#pagu1').innerHTML = `<b>${rp(pagu(pm))}</b> <span class="redup">per hari · ${fmt(pm.besar)} × ${rp(num(state.tarif.besar))} + ${fmt(pm.kecil)} × ${rp(num(state.tarif.kecil))}</span>`;
  }

  /* ---------- UI: hari ---------- */
  function renderTabs() {
    $('#dayTabs').innerHTML = state.hari.map(d => {
      const c = calcDay(d), over = c.total > c.pagu && c.pagu > 0;
      return `<button type="button" role="tab" class="hari-tab${d.id === state.aktif ? ' aktif' : ''}${over ? ' lebih' : ''}" data-day="${d.id}" aria-selected="${d.id === state.aktif}">
        <span class="ht-n">${esc(hariPendek(d))}</span><span class="ht-v">${c.total ? rp(c.total) : 'kosong'}</span></button>`;
    }).join('') + `<button type="button" class="hari-tab tambah" id="btnAddDay">${ic('plus')} Hari</button>`;
  }
  function rowHtml(r, c, i, day) {
    const u = c.u, opts = [['satuan', `per ${(r.sat || 'satuan').toLowerCase()}`]];
    if (u.g) opts.unshift(['gram', 'gram']);
    if (u.p) opts.splice(u.g ? 1 : 0, 0, ['pcs', 'pcs']);
    const dl = dasarLabel(r, r.dasar), ratio = rasio(r, day);
    const sat = SATUAN.includes(r.sat) ? SATUAN : SATUAN.concat([r.sat]);
    const isiTxt = u.fixG ? `1 ${r.sat} = ${fmt(u.g)} g` : u.fixP ? `1 ${r.sat.toLowerCase()} = 1 pcs` : [num(r.isiG) > 0 ? `1 ${r.sat.toLowerCase()} = ${fmtA(num(r.isiG))} g` : '', num(r.isiP) > 0 ? `${fmtA(num(r.isiP))} pcs` : ''].filter(Boolean).join(' · ');
    const eq = g => r.dasar !== 'gram' && g != null ? `≈ ${fmtA(g)} g` : '';
    const needIsi = !u.g && !u.p && r.nama;
    const hInfo = [c.hPcs != null && !u.fixP ? `${rp(c.hPcs)}/pcs` : '', c.hKg != null && !u.fixG ? `${rp(c.hKg)}/kg` : ''].filter(Boolean).join(' · ');
    const kelAuto = (() => { const m = stdMatch(r.nama); return m ? ': ' + KEL_LABEL[m.kel] : ''; })();
    return `<tr class="brow${r.kat === 'bumbu' ? ' bumbu' : ''}${!r.nama ? ' belum' : ''}" data-id="${r.id}">
      <td class="c-no">${i + 1}</td>
      <td class="c-nama"><input type="text" data-f="nama" list="dlHarga" value="${esc(r.nama)}" placeholder="Nama bahan" autocomplete="off" aria-label="Nama bahan">${needIsi ? `<small class="peringatan">isi berat/pcs per ${esc(r.sat.toLowerCase())} di ${ic('dots', 'mini')}</small>` : ''}</td>
      <td class="c-qty angka-sel"><input class="num${c.berubah ? ' otomatis' : ''}" inputmode="decimal" data-f="qty" value="${inVal(c.qty)}" placeholder="0" aria-label="Kuantitas total"></td>
      <td class="c-sat"><select data-f="sat" aria-label="Satuan">${sat.map(x => `<option${x === r.sat ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></td>
      <td class="c-harga angka-sel"><input class="num" inputmode="numeric" data-f="harga" value="${esc(hargaTxt(r.harga))}" placeholder="Rp" aria-label="Harga satuan"></td>
      <td class="c-total"><b data-o="total">${c.total != null ? fmt(c.total) : '–'}</b>${hInfo ? `<small>${hInfo}</small>` : ''}</td>
      <td class="c-t angka-sel"><span class="unit-in"><input class="num" inputmode="decimal" data-f="tB" value="${inVal(c.tB, tDec(r))}" placeholder="0" aria-label="Takaran porsi besar"><i>${esc(dl)}</i></span><small data-o="eqB">${eq(c.gB)}</small></td>
      <td class="c-t angka-sel"><span class="unit-in"><input class="num" inputmode="decimal" data-f="tK" value="${inVal(c.tK, tDec(r))}" placeholder="0" aria-label="Takaran porsi kecil"><i>${esc(dl)}</i></span><small data-o="eqK">${eq(c.gK)}</small></td>
      <td class="c-rp" data-o="rp">${c.rpB != null ? fmt(c.rpB) : '–'}<small>${c.rpK != null ? fmt(c.rpK) : '–'}</small></td>
      <td class="c-ikut"><select data-f="ikut" aria-label="Saat PM berubah"><option value="1"${r.ikut ? ' selected' : ''}>Ikut PM</option><option value="0"${!r.ikut ? ' selected' : ''}>Tetap</option></select></td>
      <td class="c-aksi"><button class="ikon-btn${r._open ? ' aktif' : ''}" data-f="more" type="button" aria-label="Isi kemasan & lainnya" aria-expanded="${!!r._open}">${ic('dots')}</button><button class="ikon-btn" data-f="del" type="button" aria-label="Hapus bahan">${ic('trash')}</button></td>
    </tr>
    ${r._open ? `<tr class="brow-det" data-id="${r.id}"><td></td><td colspan="10"><div class="det">
      <div class="det-grid">
        <label>Takaran dihitung per<select data-f="dasar">${opts.map(([v, t]) => `<option value="${v}"${v === r.dasar ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        ${u.fixG ? '' : `<label>Berat 1 ${esc(r.sat.toLowerCase())} (g)<input class="num" inputmode="decimal" data-f="isiG" value="${esc(r.isiG)}" placeholder="${up(r.sat) === 'LITER' ? '1000' : 'mis. 1000'}"></label>`}
        ${u.fixP ? '' : `<label>Isi pcs per ${esc(r.sat.toLowerCase())}<input class="num" inputmode="decimal" data-f="isiP" value="${esc(r.isiP)}" placeholder="mis. 10"></label>`}
        <label>Berat 1 pcs (g)<input class="num" inputmode="decimal" data-f="brtP" value="${esc(r.brtP)}" placeholder="opsional"></label>
        <label>Bagian dapat dimakan (%)<input class="num" inputmode="decimal" data-f="bdd" value="${esc(r.bdd)}" placeholder="100"></label>
        <label>Cadangan / buffer (%)<input class="num" inputmode="decimal" data-f="buf" value="${esc(r.buf)}" placeholder="0"></label>
        <label>Pembulatan qty ke atas<select data-f="step">${[['1', 'kelipatan 1'], ['0.5', 'kelipatan 0,5'], ['0.1', 'kelipatan 0,1'], ['0', 'tanpa pembulatan']].map(([v, t]) => `<option value="${v}"${String(r.step) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Jenis<select data-f="kat"><option value="bahan"${r.kat === 'bahan' ? ' selected' : ''}>Bahan baku</option><option value="bumbu"${r.kat === 'bumbu' ? ' selected' : ''}>Bumbu / pelengkap</option></select></label>
        <label>Kelompok pangan<select data-f="kel"><option value="auto">Otomatis${kelAuto}</option>${KEL.map(([v, t]) => `<option value="${v}"${r.kel === v ? ' selected' : ''}>${t}</option>`).join('')}<option value="none"${r.kel === 'none' ? ' selected' : ''}>Tidak dicek</option></select></label>
        <label class="lebar">Spesifikasi<input type="text" data-f="spek" value="${esc(r.spek)}" placeholder="mis. ukuran 10, segar"></label>
        <label class="lebar">Keterangan<input type="text" data-f="ket" value="${esc(r.ket)}"></label>
      </div>
      <p class="det-note">${isiTxt ? `<b>${esc(isiTxt)}</b> · ` : ''}Porsi kecil otomatis = ${fmt(ratio.r * 100)}% porsi besar (${esc(ratio.dasar)}). Boleh diubah langsung di kolom porsi kecil.
        <button class="tbl kecil" data-f="tosave" type="button">${ic('tag')} Simpan harga & isi ke daftar harga</button></p>
    </div></td></tr>` : ''}`;
  }
  function renderDay(keepFocus) {
    const day = dayById(state.aktif);
    const host = $('#dayBody');
    let focus = null;
    if (keepFocus && document.activeElement && host.contains(document.activeElement)) {
      const a = document.activeElement, br = a.closest('[data-id]');
      focus = { f: a.dataset.f || a.dataset.k || a.id, id: br && br.dataset.id, det: !!a.closest('.brow-det'), s: a.selectionStart, e: a.selectionEnd };
    }
    const c = calcDay(day);
    const byId = Object.fromEntries(c.rows.map(x => [x.r.id, x.c]));
    let n = 0;
    const grp = (title, kat) => {
      const list = day.bahan.filter(r => (kat === 'bahan' ? r.kat === 'bahan' : r.kat !== 'bahan'));
      return `<tbody class="grup" data-kat="${kat}"><tr class="grup-h"><td colspan="11"><b>${title}</b> <span class="redup" data-o="grp">${list.length} item · ${rp(list.reduce((a, r) => a + (byId[r.id].total || 0), 0))}</span></td></tr>
        ${list.map(r => rowHtml(r, byId[r.id], n++, day)).join('')}
        <tr class="grup-f"><td colspan="11"><button class="tambah-baris" data-add="${kat}" type="button">${ic('plus')} Tambah ${kat === 'bahan' ? 'bahan baku' : 'bumbu / pelengkap'}</button></td></tr></tbody>`;
    };
    host.innerHTML = `
      <table class="info-tbl"><tbody>
        <tr><th>${ic('cal')} Tanggal</th><td><input type="date" id="dTanggal" value="${esc(day.tanggal)}"></td><th>Penerima manfaat</th><td class="redup">${fmt(c.pm.besar)} porsi besar · ${fmt(c.pm.kecil)} porsi kecil · pagu <b>${rp(c.pagu)}</b></td></tr>
        <tr><th>Menu</th><td colspan="3"><input type="text" id="dMenu" class="caps" value="${esc(day.menu)}" placeholder="Contoh: NASI, AYAM GORENG, TUMIS KOL, TEMPE, SEMANGKA"></td></tr>
        <tr><th>PM hari ini</th><td colspan="3"><label class="cek"><input type="checkbox" id="dPmSendiri"${day.pmSendiri ? ' checked' : ''}> Berbeda dari PM mingguan</label></td></tr>
      </tbody></table>
      <div id="pmDay">${day.pmSendiri ? pmTable(day.pm) : ''}</div>
      <div class="tbl-wrap"><table class="lembar bahan-tbl">
        <colgroup><col class="w-no"><col><col class="w-qty"><col class="w-sat"><col class="w-harga"><col class="w-total"><col class="w-t"><col class="w-t"><col class="w-rp"><col class="w-ikut"><col class="w-aksi"></colgroup>
        <thead><tr><th>No</th><th>Bahan</th><th class="r">Qty total</th><th>Satuan</th><th class="r">Harga satuan</th><th class="r">Total (Rp)</th><th class="r">Porsi besar</th><th class="r">Porsi kecil</th><th class="r" title="Biaya per porsi besar (atas) dan porsi kecil (bawah)">Rp/porsi<small>besar · kecil</small></th><th>Saat PM<small>berubah</small></th><th></th></tr></thead>
        ${grp('Bahan baku', 'bahan')}
        ${grp('Bumbu & pelengkap', 'bumbu')}
        <tfoot><tr><td colspan="5" class="r"><b>Jumlah</b></td><td class="c-total"><b data-o="jumlah">${fmt(c.total)}</b></td><td colspan="2" class="redup r">Pagu ${fmt(c.pagu)}</td><td class="c-rp"><b>${fmt(c.rpB)}</b><small>${fmt(c.rpK)}</small></td><td colspan="2" class="${c.total > c.pagu && c.pagu ? 'st-high' : 'st-ok'}">${c.pagu ? (c.total > c.pagu ? 'Lebih ' : 'Sisa ') + fmt(Math.abs(c.sisa)) : ''}</td></tr></tfoot>
      </table></div>
      <p class="redup kecil-catatan">Kolom kuning = qty dihitung ulang karena PM berubah. Takaran per porsi = berat/jumlah beli sebelum dimasak. Tombol ${ic('dots', 'mini')} membuka isi kemasan, pembulatan, buffer, dan kelompok pangan.</p>
      <div class="baris hari-aksi">
        <button class="tbl" id="btnCopyDay" type="button">${ic('copy')} Salin bahan dari hari lain…</button>
        <select id="copyFrom" hidden aria-label="Salin dari hari"></select>
        <button class="tbl bahaya" id="btnDelDay" type="button">${ic('trash')} Hapus hari ini</button>
      </div>`;
    if (focus) {
      const scope = focus.id ? host.querySelector(`${focus.det ? '.brow-det' : '.brow, .pm-row'}[data-id="${focus.id}"]`) : host;
      const el = scope && (focus.id ? scope.querySelector(`[data-f="${focus.f}"], [data-k="${focus.f}"]`) : host.querySelector('#' + focus.f));
      if (el) { el.focus(); try { if (focus.s != null) el.setSelectionRange(focus.s, focus.e); } catch (e) { /* */ } }
    }
    renderTabs();
  }
  // perbarui angka tanpa membangun ulang tabel (agar ketikan tidak terganggu)
  function refreshRowsSoft(skipEl) {
    const day = dayById(state.aktif), c0 = calcDay(day);
    day.bahan.forEach(r => {
      const el = $(`.brow[data-id="${r.id}"]`); if (!el) return;
      const c = calcRow(r, day);
      const set = (f, v) => { const i = $(`[data-f="${f}"]`, el); if (i && i !== skipEl) i.value = v; };
      set('qty', inVal(c.qty)); set('tB', inVal(c.tB, tDec(r))); set('tK', inVal(c.tK, tDec(r)));
      const q = $('[data-f="qty"]', el); if (q) q.classList.toggle('otomatis', !!c.berubah);
      $('[data-o="total"]', el).textContent = c.total != null ? fmt(c.total) : '–';
      $('[data-o="rp"]', el).innerHTML = `${c.rpB != null ? fmt(c.rpB) : '–'}<small>${c.rpK != null ? fmt(c.rpK) : '–'}</small>`;
      const eq = g => r.dasar !== 'gram' && g != null ? `≈ ${fmtA(g)} g` : '';
      $('[data-o="eqB"]', el).textContent = eq(c.gB); $('[data-o="eqK"]', el).textContent = eq(c.gK);
    });
    $$('#dayBody tbody.grup').forEach(g => {
      const kat = g.dataset.kat, list = day.bahan.filter(r => (kat === 'bahan' ? r.kat === 'bahan' : r.kat !== 'bahan'));
      $('[data-o="grp"]', g).textContent = `${list.length} item · ${rp(list.reduce((a, r) => a + (calcRow(r, day).total || 0), 0))}`;
    });
    const tf = $('#dayBody tfoot');
    if (tf) tf.innerHTML = `<tr><td colspan="5" class="r"><b>Jumlah</b></td><td class="c-total"><b>${fmt(c0.total)}</b></td><td colspan="2" class="redup r">Pagu ${fmt(c0.pagu)}</td><td class="c-rp"><b>${fmt(c0.rpB)}</b><small>${fmt(c0.rpK)}</small></td><td colspan="2" class="${c0.total > c0.pagu && c0.pagu ? 'st-high' : 'st-ok'}">${c0.pagu ? (c0.total > c0.pagu ? 'Lebih ' : 'Sisa ') + fmt(Math.abs(c0.sisa)) : ''}</td></tr>`;
    renderTabs();
  }

  function bindDay() {
    const host = $('#dayBody');
    const day = () => dayById(state.aktif);
    const rowOf = el => { const b = el.closest('[data-id]'); return b && day().bahan.find(r => r.id === b.dataset.id); };
    host.addEventListener('input', e => {
      const t = e.target, d = day();
      if (t.id === 'dMenu') { const p = t.selectionStart; t.value = t.value.toUpperCase(); try { t.setSelectionRange(p, p); } catch (er) { /* */ } d.menu = t.value; save(); return; }
      if (t.closest('.pm-row')) return;
      const r = rowOf(t); if (!r) return;
      const f = t.dataset.f;
      if (f === 'nama') { r.nama = t.value; save(); return; }
      if (f === 'qty') { setQty(r, t.value, d); }
      else if (f === 'tB') {
        const v = num(t.value); r.tB = ok(v) ? v : null;
        if (r.kAuto) { r.tK = r.tB == null ? null : r.tB * rasio(r, d).r; }
        anchorFromTakaran(r, d);
      } else if (f === 'tK') { const v = num(t.value); r.tK = ok(v) ? v : null; r.kAuto = false; anchorFromTakaran(r, d); }
      else if (f === 'harga') { r.harga = t.value; }
      else if (['isiG', 'isiP', 'brtP'].includes(f)) { gantiIsi(r, d, () => { r[f] = t.value; }); save(); refreshRowsSoft(t); renderSummary(); return; }
      else if (f === 'buf') { r.buf = t.value; if (r.ikut) anchorFromTakaran(r, d); else setQty(r, r.qB, d); }
      else if (f === 'bdd' || f === 'spek' || f === 'ket') { r[f] = t.value; save(); if (f === 'bdd') renderSummary(); return; }
      else return;
      save(); refreshRowsSoft(t); renderSummary();
    });
    host.addEventListener('change', e => {
      const t = e.target, d = day();
      if (t.id === 'dTanggal') { d.tanggal = t.value; save(); renderTabs(); renderSummary(); return; }
      if (t.id === 'dPmSendiri') {
        d.pmSendiri = t.checked;
        if (t.checked && !d.pm.length) d.pm = state.pm.map(x => ({ ...x, id: uid() }));
        save(); renderDay(); renderSummary(); return;
      }
      if (t.id === 'copyFrom') { salinHari(t.value); return; }
      if (t.closest('.pm-row')) return;
      const r = rowOf(t); if (!r) return;
      const f = t.dataset.f;
      if (f === 'nama') {
        if (isiDariHarga(r)) {
          if (!r.dasarSet) { const old = r.dasar; r.dasar = dasarDefault(r); konversiDasar(r, old, r.dasar); }
          if (r.qB != null) setQty(r, r.qB, d);
        }
      } else if (f === 'sat') { gantiIsi(r, d, () => { r.sat = t.value; }); }
      else if (f === 'dasar') { const old = r.dasar; r.dasar = t.value; r.dasarSet = true; konversiDasar(r, old, r.dasar); }
      else if (f === 'ikut') { const c = calcRow(r, d); r.ikut = t.value === '1'; if (c.qty != null) { r.qB = c.qty; r.tB = c.tB; r.tK = c.tK; r.pB = { b: pmOf(d).besar, k: pmOf(d).kecil }; } }
      else if (f === 'step') { r.step = t.value; if (r.ikut && r.tB != null) anchorFromTakaran(r, d); }
      else if (f === 'harga') { t.value = hargaTxt(t.value); return; }
      else if (['isiG', 'isiP', 'brtP'].includes(f)) { /* sudah diproses saat diketik */ }
      else if (f === 'kat') { r.kat = t.value; }
      else if (f === 'kel') { r.kel = t.value; }
      else return;
      save(); renderDay(true); renderSummary();
    });
    host.addEventListener('click', e => {
      const t = e.target.closest('button, [data-add]'), d = day();
      if (!t) return;
      if (t.dataset.add) { const r = blankRow(t.dataset.add); d.bahan.push(r); save(); renderDay(); const el = $(`.brow[data-id="${r.id}"] [data-f="nama"]`); if (el) el.focus(); return; }
      const f = t.dataset.f;
      if (f === 'more') { const r = rowOf(t); r._open = !r._open; renderDay(); const b = $(`.brow[data-id="${r.id}"] [data-f="more"]`); if (b) b.focus(); return; }
      if (f === 'del') { const r = rowOf(t); askConfirm(`Hapus ${r.nama || 'bahan ini'}?`, () => { d.bahan = d.bahan.filter(x => x !== r); save(); renderDay(); renderSummary(); }); return; }
      if (f === 'tosave') { const r = rowOf(t); simpanKeHarga(r); save(); renderHarga(); toast(`${r.nama} disimpan ke daftar harga`); return; }
      if (t.id === 'btnDelDay') {
        if (state.hari.length <= 1) { toast('Minimal satu hari'); return; }
        askConfirm(`Hapus ${judulHari(d)} beserta semua bahannya?`, () => { const i = state.hari.indexOf(d); state.hari.splice(i, 1); state.aktif = state.hari[Math.max(0, i - 1)].id; save(); renderAll(); });
        return;
      }
      if (t.id === 'btnCopyDay') {
        const s = $('#copyFrom');
        s.innerHTML = '<option value="">Pilih hari sumber…</option>' + state.hari.filter(x => x !== d).map(x => `<option value="${x.id}">${esc(judulHari(x))} (${x.bahan.length} bahan)</option>`).join('');
        s.hidden = false; s.focus();
      }
    });
    bindPm(host, () => day().pm);
  }
  // ganti satuan/isi kemasan: kuantitas total tetap, takaran per porsi menyesuaikan
  function gantiIsi(r, d, mutate) {
    const c = calcRow(r, d), q = c.qty;
    const old = r.dasar;
    mutate();
    if (!r.dasarSet || !per(r, r.dasar)) { r.dasar = dasarDefault(r); }
    if (!per(r, r.dasar)) r.dasar = 'satuan';
    if (q != null) setQty(r, q, d); else if (old !== r.dasar) { r.tB = null; r.tK = null; }
  }
  function konversiDasar(r, from, to) {
    const pf = per(r, from), pt = per(r, to);
    if (pf && pt) { if (ok(r.tB)) r.tB = r.tB / pf * pt; if (ok(r.tK)) r.tK = r.tK / pf * pt; }
  }
  function salinHari(id) {
    const src = state.hari.find(x => x.id === id); const d = dayById(state.aktif);
    if (!src) return;
    const go = () => { d.bahan = src.bahan.map(r => ({ ...r, id: uid(), _open: false, pB: { ...r.pB } })); save(); renderDay(); renderSummary(); toast(`Bahan disalin dari ${judulHari(src)}`); };
    if (d.bahan.length) askConfirm(`Ganti ${d.bahan.length} bahan di ${judulHari(d)} dengan bahan dari ${judulHari(src)}?`, go); else go();
  }

  /* ---------- UI: ringkasan ---------- */
  function renderSummary() {
    const day = dayById(state.aktif), c = calcDay(day);
    const tb = num(state.tarif.besar), tk = num(state.tarif.kecil);
    const over = c.pagu && c.total > c.pagu;
    $('#hariJudul').textContent = judulHari(day);
    const stat = (lbl, val, sub, cls = '') => `<div class="stat ${cls}"><span>${lbl}</span><b>${val}</b><small>${sub}</small></div>`;
    const porsi = (lbl, v, t, has) => { const s = !has || !ok(v) || !t ? '' : v > t ? 'merah' : 'hijau'; return stat(lbl, has ? rp(v) : '–', has && t ? `anggaran ${rp(t)} · ${v > t ? 'lebih ' + rp(v - t) : 'sisa ' + rp(t - v)}` : `anggaran ${rp(t)}`, s); };
    $('#ringkas').innerHTML = `
      <div class="stat-grid">
        ${stat('Total RAB', rp(c.total), `${fmt(c.rows.filter(x => x.r.nama).length)} bahan`, 'utama-stat')}
        ${stat('Pagu', rp(c.pagu), `${fmt(c.pm.total)} PM · ${fmt(c.pm.besar)} besar · ${fmt(c.pm.kecil)} kecil`)}
        ${stat(over ? 'Melebihi pagu' : 'Sisa pagu', c.pagu ? rp(Math.abs(c.sisa)) : '–', c.pagu ? `${fmt(c.total / c.pagu * 100)}% terpakai` : 'isi jumlah PM', c.pagu ? (over ? 'merah' : 'hijau') : '')}
        ${porsi('Biaya per porsi besar', c.rpB, tb, c.pm.besar > 0)}
        ${porsi('Biaya per porsi kecil', c.rpK, tk, c.pm.kecil > 0)}
      </div>
      <div class="pagu-bar${over ? ' merah' : ''}"><i style="width:${c.pagu ? Math.min(100, c.total / c.pagu * 100) : 0}%"></i></div>
      ${c.tanpaHarga || c.tanpaQty ? `<p class="catatan-kuning">${[c.tanpaHarga ? `${c.tanpaHarga} bahan belum ada harga` : '', c.tanpaQty ? `${c.tanpaQty} bahan belum ada qty/takaran` : ''].filter(Boolean).join(' · ')}</p>` : ''}`;
    // cek standar porsi
    const kelRows = KEL.filter(([k]) => c.kel[k]).map(([k, lbl]) => {
      const x = c.kel[k];
      const cell = g => { const v = x[g]; const s = v.kurangData ? 'na' : statusPct(v.pct); return `<td class="r st-${s}" title="${esc(v.items.map(i => `${i.nama}: ${i.pct == null ? 'isi berat' : fmt(i.pct) + '%'} (standar ${fmtA(i.st.gram)} g ${i.st.ref})`).join('\n'))}">${v.kurangData ? '?' : fmt(v.pct) + '%'}</td>`; };
      const status = g => x[g].kurangData ? 'na' : statusPct(x[g].pct);
      const sb = status('besar'), sk = status('kecil');
      const lbS = sb === sk ? STATUS_TXT[sb] : `${STATUS_TXT[sb]} / ${STATUS_TXT[sk]}`;
      return `<tr><th>${lbl}<small>${esc(x.besar.items.map(i => i.nama).join(', '))}</small></th>${cell('besar')}${cell('kecil')}<td><span class="lencana st-${sb === 'ok' && sk === 'ok' ? 'ok' : sb === 'na' || sk === 'na' ? 'na' : sb === 'high' || sk === 'high' ? 'high' : 'low'}">${lbS}</span></td></tr>`;
    }).join('');
    const miss = []; Object.values(c.kel).forEach(x => ['besar', 'kecil'].forEach(g => x[g].items.forEach(i => { if (i.pct == null && !miss.includes(i.nama)) miss.push(i.nama); })));
    $('#cekStd').innerHTML = kelRows ? `<table class="lembar ringkas-tbl"><thead><tr><th>Kelompok pangan</th><th class="r">Besar</th><th class="r">Kecil</th><th>Status</th></tr></thead><tbody>${kelRows}</tbody></table>
      ${miss.length ? `<p class="catatan-kuning">Tanda ? : isi berat per kemasan / per pcs untuk ${esc(miss.join(', '))}.</p>` : ''}
      <p class="redup kecil-catatan">Persen = berat bersih per porsi ÷ standar porsi Juknis MBG 2026 (rata-rata tertimbang PM), bahan sekelompok dijumlahkan, toleransi ±10%.</p>`
      : '<p class="kosong">Belum ada bahan baku yang dikenali kelompok pangannya. Pilih kelompok lewat tombol ⋯ di tiap bahan.</p>';
    // rekap minggu
    const week = state.hari.map(d => ({ d, c: calcDay(d) }));
    const wT = week.reduce((a, x) => a + x.c.total, 0), wP = week.reduce((a, x) => a + x.c.pagu, 0);
    $('#rekap').innerHTML = `<table class="lembar ringkas-tbl"><thead><tr><th>Hari</th><th class="r">Total RAB</th><th class="r">Pagu</th><th class="r">Sisa / lebih</th></tr></thead><tbody>
      ${week.map(({ d, c: x }) => `<tr class="${d.id === state.aktif ? 'pilih' : ''}"><th><button class="tautan" data-day="${d.id}" type="button">${esc(hariPendek(d))}</button></th><td class="r">${fmt(x.total)}</td><td class="r">${fmt(x.pagu)}</td><td class="r ${x.total > x.pagu && x.pagu ? 'st-high' : 'st-ok'}">${x.pagu ? (x.total > x.pagu ? 'lebih ' : 'sisa ') + fmt(Math.abs(x.pagu - x.total)) : '–'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th>Total</th><td class="r">${fmt(wT)}</td><td class="r">${fmt(wP)}</td><td class="r ${wT > wP ? 'st-high' : 'st-ok'}">${wP ? (wT > wP ? 'lebih ' : 'sisa ') + fmt(Math.abs(wP - wT)) : '–'}</td></tr></tfoot></table>`;
  }

  /* ---------- UI: daftar harga ---------- */
  function renderHarga() {
    const q = up($('#hargaCari').value);
    const list = state.harga.map((h, i) => ({ h, i })).filter(({ h }) => !q || up(h.nama).includes(q));
    $('#hargaCount').textContent = `Menampilkan ${Math.min(80, list.length)} dari ${list.length} bahan`;
    const show = list.slice(0, 80);
    $('#hargaTbl').innerHTML = `<thead><tr><th class="c-no">No</th><th>Nama bahan</th><th class="r">Harga (Rp)</th><th>Satuan</th><th class="r">Berat/satuan (g)</th><th class="r">Pcs/satuan</th><th class="r">Berat 1 pcs (g)</th><th class="c-aksi"></th></tr></thead><tbody>
      ${show.map(({ h, i }, k) => `<tr data-i="${i}"><td class="c-no">${k + 1}</td>
        <td><input type="text" data-h="nama" value="${esc(h.nama)}" class="caps"></td>
        <td class="angka-sel"><input class="num" data-h="harga" value="${esc(ok(num(h.harga)) ? fmt(num(h.harga)) : h.harga)}" inputmode="numeric"></td>
        <td><input type="text" data-h="sat" value="${esc(h.sat)}" list="dlSat" placeholder="–"></td>
        <td class="angka-sel"><input class="num" data-h="isiG" value="${esc(h.isiG)}" inputmode="decimal"></td>
        <td class="angka-sel"><input class="num" data-h="isiP" value="${esc(h.isiP)}" inputmode="decimal"></td>
        <td class="angka-sel"><input class="num" data-h="brtP" value="${esc(h.brtP)}" inputmode="decimal"></td>
        <td class="c-aksi"><button class="ikon-btn" data-h="del" type="button" aria-label="Hapus">${ic('trash')}</button></td></tr>`).join('')}
      ${list.length > show.length ? `<tr><td colspan="8" class="kosong">${list.length - show.length} bahan lain. Ketik di kotak cari untuk menemukannya.</td></tr>` : ''}</tbody>`;
    $('#dlHarga').innerHTML = state.harga.map(h => `<option value="${esc(h.nama)}">${num(h.harga) > 0 ? rp(num(h.harga)) : ''}${h.sat ? ' / ' + esc(h.sat) : ''}</option>`).join('');
  }
  function bindHarga() {
    $('#hargaCari').addEventListener('input', renderHarga);
    $('#btnHargaAdd').addEventListener('click', () => { state.harga.unshift({ nama: '', harga: '', sat: '', isiG: '', isiP: '', brtP: '', bdd: '' }); $('#hargaCari').value = ''; save(); renderHarga(); const i = $('#hargaTbl [data-h="nama"]'); if (i) i.focus(); });
    $('#hargaTbl').addEventListener('input', e => {
      const tr = e.target.closest('tr'); const k = e.target.dataset.h; if (!tr || !k) return;
      const h = state.harga[+tr.dataset.i];
      if (k === 'nama') { const p = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); try { e.target.setSelectionRange(p, p); } catch (er) { /* */ } }
      h[k] = ['harga', 'isiG', 'isiP', 'brtP'].includes(k) ? (ok(num(e.target.value)) ? num(e.target.value) : '') : e.target.value;
      save();
    });
    $('#hargaTbl').addEventListener('change', () => renderHarga());
    $('#hargaTbl').addEventListener('click', e => {
      const b = e.target.closest('[data-h="del"]'); if (!b) return;
      const i = +b.closest('tr').dataset.i; const h = state.harga[i];
      askConfirm(`Hapus ${h.nama || 'baris ini'} dari daftar harga?`, () => { state.harga.splice(i, 1); save(); renderHarga(); });
    });
  }

  /* ---------- TTD ---------- */
  function renderTtd() {
    $('#ttdTbl').innerHTML = `<thead><tr><th class="c-no">No</th><th>Jabatan</th><th>Nama</th></tr></thead><tbody>${state.ttd.map((t, i) => `<tr class="ttd-row" data-i="${i}"><td class="c-no">${i + 1}</td>
      <td><input type="text" data-t="jabatan" value="${esc(t.jabatan)}"></td><td><input type="text" data-t="nama" value="${esc(t.nama)}" placeholder="Nama lengkap"></td></tr>`).join('')}</tbody>`;
  }

  /* ---------- dialog & toast ---------- */
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
  function askConfirm(text, yes) {
    const d = $('#dlgAsk'); $('#askText').textContent = text;
    const done = v => { d.close(); $('#askYes').onclick = null; $('#askNo').onclick = null; if (v) yes(); };
    $('#askYes').onclick = () => done(true); $('#askNo').onclick = () => done(false);
    if (d.showModal) d.showModal(); else if (window.confirm(text)) yes();
  }

  /* ---------- impor Excel ---------- */
  let impData = null;
  const cellVal = c => { const v = c && c.value; if (v == null) return null; if (typeof v === 'object') { if ('result' in v) return v.result; if (v.richText) return v.richText.map(x => x.text).join(''); if (v.text) return v.text; } return v; };
  async function bacaXls(file) {
    if (!window.ExcelJS) throw new Error('Pustaka Excel belum termuat, coba lagi sebentar.');
    const wb = new window.ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const out = { hari: [], harga: [], pagu: null };
    wb.eachSheet(ws => {
      if (/DAFTAR HARGA/i.test(ws.name)) {
        ws.eachRow(row => { const n = cellVal(row.getCell(1)), h = cellVal(row.getCell(2)); if (n && typeof h === 'number') out.harga.push([String(n).trim(), h]); });
        return;
      }
      let hdr = null;
      for (let r = 1; r <= 40 && !hdr; r++) { const row = ws.getRow(r); for (let c = 1; c <= 15; c++) { if (/^bahan\s*baku$/i.test(String(cellVal(row.getCell(c)) || '').trim())) { hdr = { r, c }; break; } } }
      if (!hdr) return;
      const H = ws.getRow(hdr.r), col = re => { for (let c = 1; c <= 20; c++) if (re.test(String(cellVal(H.getCell(c)) || ''))) return c; return null; };
      const cQ = col(/kuantitas|qty|jumlah/i), cS = col(/^satuan/i), cSp = col(/spesifikasi/i), cH = col(/harga\s*satuan/i), cK = col(/^ket/i);
      let judul = '', tgl = '';
      for (let r = 1; r < hdr.r; r++) { for (let c = 1; c <= 4; c++) { const v = String(cellVal(ws.getRow(r).getCell(c)) || ''); if (/(SENIN|SELASA|RABU|KAMIS|JUM.?AT|SABTU|MINGGU)\s*,/i.test(v)) judul = v.trim(); } }
      const m = judul.match(/(\d{1,2})\s+([A-Z]+)\s+(\d{4})/i);
      if (m) { const bi = BULAN.indexOf(m[2].toUpperCase()); if (bi >= 0) tgl = `${m[3]}-${String(bi + 1).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`; }
      const items = []; let kat = 'bahan', paguHari = null;
      for (let r = hdr.r + 1; r <= hdr.r + 80; r++) {
        const row = ws.getRow(r);
        const a = String(cellVal(row.getCell(1)) || '').trim();
        if (/^PAGU/i.test(a)) { for (let c = 2; c <= 15; c++) { const v = cellVal(row.getCell(c)); if (typeof v === 'number') { paguHari = v; break; } } break; }
        if (/^JUMLAH/i.test(a)) continue;
        const mk = String(cellVal(row.getCell(hdr.c - 1)) || '').trim().toUpperCase();
        if (mk === 'BAHAN BAKU') { kat = 'bahan'; continue; }
        if (/^BUMBU/.test(mk)) { kat = 'bumbu'; continue; }
        const nama = String(cellVal(row.getCell(hdr.c)) || '').trim();
        if (!nama) continue;
        const qty = num(cellVal(row.getCell(cQ))), harga = num(cellVal(row.getCell(cH)));
        items.push({ kat, nama, qty: ok(qty) ? qty : null, sat: satNorm(cellVal(row.getCell(cS)) || 'Kg'), harga: ok(harga) ? harga : '', spek: cSp ? String(cellVal(row.getCell(cSp)) || '') : '', ket: cK ? String(cellVal(row.getCell(cK)) || '') : '' });
      }
      if (paguHari && !out.pagu) out.pagu = paguHari;
      out.hari.push({ sheet: ws.name, judul, tgl, items });
    });
    return out;
  }
  function bindImport() {
    const dlg = $('#dlgImport');
    $('#btnImportXls').addEventListener('click', () => { impData = null; $('#fXls').value = ''; $('#impPrev').innerHTML = ''; $('#impApply').disabled = true; dlg.showModal(); });
    $('#impCancel').addEventListener('click', () => dlg.close());
    $('#fXls').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      $('#impPrev').innerHTML = '<p class="muted">Membaca file…</p>';
      try {
        impData = await bacaXls(f);
        if (!impData.hari.length) throw new Error('Tidak ditemukan sheet berisi kolom "Bahan Baku".');
        const pm = pmOf(null);
        $('#impPrev').innerHTML = `<ul>${impData.hari.map(h => `<li><b>${esc(h.judul || h.sheet)}</b>: ${h.items.length} bahan, ${rp(h.items.reduce((a, i) => a + (i.qty || 0) * (num(i.harga) || 0), 0))}</li>`).join('')}</ul>
          ${impData.harga.length ? `<p>Daftar harga: ${impData.harga.length} bahan (harga lama diperbarui).</p>` : ''}
          ${impData.pagu ? `<p>Pagu di file: <b>${rp(impData.pagu)}</b>. PM saat ini: ${fmt(pm.besar)} besar + ${fmt(pm.kecil)} kecil = pagu ${rp(pagu(pm))}.${Math.abs(pagu(pm) - impData.pagu) > 1 ? ' <b class="t-high">Belum sama — periksa jumlah PM di langkah 1 setelah impor.</b>' : ''}</p>` : ''}
          <p class="tiny">Semua hari yang ada sekarang diganti dengan isi file. Takaran per porsi dihitung dari qty file dan PM saat ini.</p>`;
        $('#impApply').disabled = false;
      } catch (err) { $('#impPrev').innerHTML = `<p class="t-high">${esc(err.message || err)}</p>`; }
    });
    $('#impApply').addEventListener('click', () => {
      if (!impData) return;
      impData.harga.forEach(([n, h]) => { const x = findHarga(n); if (x) x.harga = h; else state.harga.push({ nama: up(n), harga: h, sat: '', isiG: '', isiP: '', brtP: '', bdd: '' }); });
      state.hari = impData.hari.map(h => {
        const day = { id: uid(), tanggal: h.tgl, menu: '', pmSendiri: false, pm: [], bahan: [], nama: h.sheet };
        h.items.forEach(i => { const r = Object.assign(blankRow(i.kat), { nama: i.nama, sat: i.sat, harga: String(i.harga), spek: i.spek, ket: i.ket }); isiDariHarga(r); r.dasar = dasarDefault(r); day.bahan.push(r); if (i.qty != null) setQty(r, i.qty, day); });
        return day;
      });
      const ts = state.hari.map(d => d.tanggal).filter(Boolean).sort();
      if (ts.length) { const a = new Date(ts[0] + 'T00:00:00'), b = new Date(ts[ts.length - 1] + 'T00:00:00'); state.periode = a.getMonth() === b.getMonth() ? `${a.getDate()} - ${b.getDate()} ${BULAN[b.getMonth()]} ${b.getFullYear()}` : `${a.getDate()} ${BULAN[a.getMonth()]} - ${b.getDate()} ${BULAN[b.getMonth()]} ${b.getFullYear()}`; }
      state.aktif = state.hari[0].id;
      dlg.close(); save(); renderAll(); toast('RAB dari Excel sudah dimasukkan');
    });
  }

  /* ---------- Excel ---------- */
  const BORDER = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
  const sheetName = (d, used) => { let n = judulHari(d).replace(/[,']/g, '').replace(/\s+\d{4}$/, '').slice(0, 31); let k = n, i = 2; while (used.has(k)) k = n.slice(0, 28) + ' ' + i++; used.add(k); return k; };
  async function unduhExcel() {
    if (!window.ExcelJS) { toast('Pustaka Excel belum termuat, coba lagi sebentar'); return; }
    const wb = new window.ExcelJS.Workbook(); wb.creator = CREDIT;
    const rek = wb.addWorksheet('REKAP RAB');
    const used = new Set(['REKAP RAB']);
    const names = state.hari.map(d => sheetName(d, used));
    const fNum = '#,##0', fDec = '#,##0.##';
    state.hari.forEach((day, di) => {
      const ws = wb.addWorksheet(names[di], { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } });
      const c = calcDay(day);
      ws.columns = [5, 26, 10, 10, 18, 14, 16, 12, 12, 12, 13, 13, 16].map(w => ({ width: w }));
      const L = 13;
      let r = 1;
      state.kop.filter(Boolean).forEach((k, i) => { ws.mergeCells(r, 1, r, L); const cl = ws.getCell(r, 1); cl.value = k; cl.font = { bold: true, size: i ? 11 : 12 }; cl.alignment = { horizontal: 'center' }; r++; });
      r++;
      ws.mergeCells(r, 1, r, L); Object.assign(ws.getCell(r, 1), { value: 'RENCANA ANGGARAN BIAYA (RAB) BAHAN', font: { bold: true, size: 13 }, alignment: { horizontal: 'center' } }); r++;
      ws.mergeCells(r, 1, r, L); Object.assign(ws.getCell(r, 1), { value: judulHari(day), font: { bold: true }, alignment: { horizontal: 'center' } }); r += 2;
      const info = (lbl, v, fmtx) => { ws.getCell(r, 1).value = lbl; ws.mergeCells(r, 1, r, 2); ws.getCell(r, 1).font = { bold: true }; const cl = ws.getCell(r, 3); cl.value = v; if (fmtx) cl.numFmt = fmtx; ws.mergeCells(r, 3, r, 7); return r++; };
      info('MENU', day.menu || '-');
      const rB = info('PM PORSI BESAR', c.pm.besar, fNum), rK = info('PM PORSI KECIL', c.pm.kecil, fNum);
      const rTB = info('ANGGARAN PORSI BESAR', num(state.tarif.besar) || 0, '"Rp"#,##0'), rTK = info('ANGGARAN PORSI KECIL', num(state.tarif.kecil) || 0, '"Rp"#,##0');
      r++;
      const head = ['NO', 'BAHAN', 'KUANTITAS', 'SATUAN', 'SPESIFIKASI', 'HARGA SATUAN', 'TOTAL HARGA', 'HARGA / PCS', 'PORSI BESAR', 'PORSI KECIL', 'RP / PORSI BESAR', 'RP / PORSI KECIL', 'KETERANGAN'];
      head.forEach((h, i) => { const cl = ws.getCell(r, i + 1); cl.value = h; cl.font = { bold: true, color: { argb: 'FF3D3270' } }; cl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9E1FF' } }; cl.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; cl.border = BORDER; });
      ws.getRow(r).height = 30; r++;
      const first = r; let no = 1;
      [['bahan', 'BAHAN BAKU'], ['bumbu', 'BUMBU & PELENGKAP']].forEach(([k, lbl]) => {
        const xs = c.rows.filter(x => (k === 'bahan' ? x.r.kat === 'bahan' : x.r.kat !== 'bahan') && x.r.nama);
        if (!xs.length) return;
        ws.mergeCells(r, 1, r, L); Object.assign(ws.getCell(r, 1), { value: lbl, font: { bold: true }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F4FF' } }, border: BORDER }); r++;
        xs.forEach(({ r: b, c: x }) => {
          const dl = b.dasar === 'gram' ? 'g' : b.dasar === 'pcs' ? 'pcs' : (b.sat || '').toLowerCase();
          const tk = t => ok(t) ? `${fmtA(t)} ${dl}` + (b.dasar !== 'gram' && x.u.g ? ` (≈${fmtA(t * x.u.g / per(b, b.dasar))} g)` : '') : '-';
          const vals = [no++, b.nama, x.qty, b.sat, b.spek || '', ok(x.harga) ? x.harga : null, null, x.hPcs, tk(x.tB), tk(x.tK), x.rpB, x.rpK, b.ket || ''];
          vals.forEach((v, i) => { const cl = ws.getCell(r, i + 1); cl.value = v; cl.border = BORDER; cl.alignment = { vertical: 'middle', wrapText: i === 1 || i === 4 || i > 7 }; });
          ws.getCell(r, 7).value = { formula: `IF(OR(C${r}="",F${r}=""),"",C${r}*F${r})`, result: x.total == null ? '' : x.total };
          ws.getCell(r, 3).numFmt = fDec; [6, 7, 8, 11, 12].forEach(i => { ws.getCell(r, i).numFmt = '#,##0'; });
          r++;
        });
      });
      const last = r - 1;
      ws.mergeCells(r, 1, r, 6); Object.assign(ws.getCell(r, 1), { value: 'JUMLAH', font: { bold: true }, alignment: { horizontal: 'right' }, border: BORDER });
      Object.assign(ws.getCell(r, 7), { value: { formula: `SUM(G${first}:G${last})`, result: c.total }, numFmt: '#,##0', font: { bold: true }, border: BORDER });
      const rJ = r++;
      ws.mergeCells(r, 1, r, 6); Object.assign(ws.getCell(r, 1), { value: 'PAGU (PM × ANGGARAN PER PORSI)', font: { bold: true }, alignment: { horizontal: 'right' }, border: BORDER });
      Object.assign(ws.getCell(r, 7), { value: { formula: `C${rB}*C${rTB}+C${rK}*C${rTK}`, result: c.pagu }, numFmt: '#,##0', font: { bold: true }, border: BORDER });
      const rP = r++;
      ws.mergeCells(r, 1, r, 6); Object.assign(ws.getCell(r, 1), { value: 'SELISIH PAGU', font: { bold: true }, alignment: { horizontal: 'right' }, border: BORDER });
      Object.assign(ws.getCell(r, 7), { value: { formula: `G${rP}-G${rJ}`, result: c.sisa }, numFmt: '#,##0;[Red]-#,##0', font: { bold: true }, border: BORDER });
      Object.assign(ws.getCell(r, 8), { value: { formula: `IF(G${rJ}>G${rP},"MELEBIHI PAGU","DALAM PAGU")`, result: c.total > c.pagu ? 'MELEBIHI PAGU' : 'DALAM PAGU' }, font: { bold: true } });
      r += 2;
      ws.getCell(r, 1).value = 'Catatan: takaran per porsi = berat/jumlah beli sebelum dimasak. Harga per pcs dihitung dari harga satuan ÷ isi pcs per satuan.'; ws.getCell(r, 1).font = { italic: true, size: 9 }; r += 2;
      ws.getCell(r, 11).value = `${state.kota ? state.kota + ', ' : ''}${judulHari(day).split(', ')[1] || ''}`; r++;
      const tc = [2, 5, 8, 11];
      state.ttd.forEach((t, i) => { ws.getCell(r, tc[i]).value = t.jabatan; ws.getCell(r, tc[i]).font = { bold: true }; ws.getCell(r + 4, tc[i]).value = `(${t.nama || '..................................'})`; });
      r += 6;
      ws.getCell(r, 1).value = CREDIT; ws.getCell(r, 1).font = { size: 8, color: { argb: 'FF667472' } };
    });
    // rekap
    rek.columns = [22, 18, 18, 18, 16, 16, 16].map(w => ({ width: w }));
    rek.mergeCells('A1:G1'); Object.assign(rek.getCell('A1'), { value: `REKAP RAB ${state.periode || ''}`.trim(), font: { bold: true, size: 13 } });
    const rh = ['HARI', 'TOTAL RAB (Rp)', 'PAGU (Rp)', 'SELISIH PAGU (Rp)', 'STATUS', 'RP / PORSI BESAR', 'RP / PORSI KECIL'];
    rh.forEach((h, i) => { const cl = rek.getCell(3, i + 1); cl.value = h; cl.font = { bold: true, color: { argb: 'FF3D3270' } }; cl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9E1FF' } }; cl.border = BORDER; cl.alignment = { horizontal: 'center', wrapText: true }; });
    state.hari.forEach((d, i) => {
      const c = calcDay(d), r = 4 + i;
      const vals = [judulHari(d), c.total, c.pagu, null, null, c.pm.besar ? c.rpB : null, c.pm.kecil ? c.rpK : null];
      vals.forEach((v, j) => { const cl = rek.getCell(r, j + 1); cl.value = v; cl.border = BORDER; if (j) cl.numFmt = '#,##0'; });
      rek.getCell(r, 4).value = { formula: `C${r}-B${r}`, result: c.sisa }; rek.getCell(r, 4).numFmt = '#,##0;[Red]-#,##0';
      rek.getCell(r, 5).value = { formula: `IF(B${r}>C${r},"MELEBIHI PAGU","DALAM PAGU")`, result: c.total > c.pagu ? 'MELEBIHI PAGU' : 'DALAM PAGU' };
    });
    const tr = 4 + state.hari.length;
    rek.getCell(tr, 1).value = 'TOTAL'; rek.getCell(tr, 1).font = { bold: true };
    ['B', 'C', 'D'].forEach(col => { const cl = rek.getCell(`${col}${tr}`); cl.value = { formula: `SUM(${col}4:${col}${tr - 1})` }; cl.numFmt = '#,##0;[Red]-#,##0'; cl.font = { bold: true }; });
    for (let j = 1; j <= 7; j++) rek.getCell(tr, j).border = BORDER;
    rek.getCell(tr + 2, 1).value = CREDIT; rek.getCell(tr + 2, 1).font = { size: 8, color: { argb: 'FF667472' } };
    // daftar harga
    const dh = wb.addWorksheet('Daftar Harga');
    dh.columns = [34, 14, 12, 16, 14, 16].map(w => ({ width: w }));
    dh.addRow(['DAFTAR HARGA ITEM BAHAN BAKU']).font = { bold: true, size: 12 };
    dh.addRow([]);
    const hr = dh.addRow(['Nama Item', 'Harga (Rp)', 'Satuan', 'Berat/satuan (g)', 'Pcs/satuan', 'Berat 1 pcs (g)']); hr.font = { bold: true };
    state.harga.filter(h => h.nama).sort((a, b) => up(a.nama).localeCompare(up(b.nama))).forEach(h => { const x = dh.addRow([up(h.nama), num(h.harga) || null, h.sat || '', num(h.isiG) || null, num(h.isiP) || null, num(h.brtP) || null]); x.getCell(2).numFmt = '#,##0'; });
    wb.views = [{ activeTab: 0 }];
    const buf = await wb.xlsx.writeBuffer();
    simpanFile(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `RAB_${(state.periode || judulHari(state.hari[0])).replace(/[^\w-]+/g, '_')}.xlsx`);
  }
  function simpanFile(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast(`${name} diunduh`);
  }

  /* ---------- PDF (A4 tegak, teks vektor) ---------- */
  function pdfDoc(days) {
    if (!window.jspdf) { toast('Pustaka PDF belum termuat, coba lagi sebentar'); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const W = 210, M = 12, CW = W - 2 * M;
    const COLS = [{ h: 'No', w: 8, a: 'c' }, { h: 'Bahan', w: 40 }, { h: 'Qty', w: 14, a: 'r' }, { h: 'Satuan', w: 15 }, { h: 'Harga satuan', w: 21, a: 'r' }, { h: 'Total harga', w: 24, a: 'r' }, { h: 'Harga/pcs', w: 17, a: 'r' }, { h: 'Porsi besar', w: 23, a: 'r' }, { h: 'Porsi kecil', w: 24, a: 'r' }];
    const scale = CW / COLS.reduce((a, c) => a + c.w, 0); COLS.forEach(c => { c.w *= scale; });
    let y;
    const page = (judul) => {
      y = M;
      if (LOGO) { try { doc.addImage(LOGO, 'PNG', M, y, 17, 17); } catch (e) { /* abaikan */ } }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      state.kop.filter(Boolean).forEach((k, i) => { doc.setFontSize(i ? 9.5 : 11); doc.text(k, W / 2, y + 4, { align: 'center' }); y += i ? 4.6 : 5.2; });
      doc.setLineWidth(0.6); doc.line(M, y + 1, W - M, y + 1); doc.setLineWidth(0.2); doc.line(M, y + 2, W - M, y + 2); y += 8;
      doc.setFontSize(12); doc.text(judul, W / 2, y, { align: 'center' }); y += 6;
    };
    const wrap = (t, w) => doc.splitTextToSize(String(t), w - 2.4);
    const table = (rows, opts = {}) => {
      doc.setFontSize(8);
      const drawHead = () => {
        doc.setFont('helvetica', 'bold'); doc.setTextColor(61, 50, 112);
        let x = M; const h = 8;
        COLS.forEach(c => { doc.setFillColor(233, 225, 255); doc.rect(x, y, c.w, h, 'FD'); const ls = wrap(c.h, c.w); doc.text(ls, x + c.w / 2, y + (h - (ls.length - 1) * 3.2) / 2 + 1, { align: 'center' }); x += c.w; });
        doc.setTextColor(0); doc.setFont('helvetica', 'normal'); y += h;
      };
      drawHead();
      rows.forEach(row => {
        if (row.group) {
          if (y + 6 > 285) { doc.addPage(); y = M; drawHead(); }
          doc.setFillColor(247, 244, 255); doc.rect(M, y, CW, 5.5, 'FD'); doc.setFont('helvetica', 'bold'); doc.text(row.group, M + 2, y + 3.9); doc.setFont('helvetica', 'normal'); y += 5.5; return;
        }
        const cells = row.map((v, i) => wrap(v == null ? '' : v, COLS[i].w));
        const h = Math.max(5.5, Math.max(...cells.map(l => l.length)) * 3.3 + 2.2);
        if (y + h > 285) { doc.addPage(); y = M; drawHead(); }
        let x = M;
        cells.forEach((ls, i) => {
          const c = COLS[i]; doc.rect(x, y, c.w, h);
          const tx = c.a === 'r' ? x + c.w - 1.2 : c.a === 'c' ? x + c.w / 2 : x + 1.2;
          doc.text(ls, tx, y + 3.9, { align: c.a === 'r' ? 'right' : c.a === 'c' ? 'center' : 'left' });
          x += c.w;
        });
        y += h;
      });
    };
    const footer = () => {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(102, 116, 114); doc.text(`RAB ${state.periode || ''}`.trim(), M, 292); doc.text(`Halaman ${i} dari ${n}`, W - M, 292, { align: 'right' }); doc.text(CREDIT, W / 2, 292, { align: 'center' }); doc.setTextColor(0); }
    };
    days.forEach((day, di) => {
      if (di) doc.addPage();
      const c = calcDay(day);
      page('RENCANA ANGGARAN BIAYA (RAB) BAHAN');
      doc.setFontSize(10); doc.text(judulHari(day), W / 2, y, { align: 'center' }); y += 6;
      doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
      const kv = [['Menu', day.menu || '-'], ['Penerima manfaat', `${fmt(c.pm.besar)} porsi besar + ${fmt(c.pm.kecil)} porsi kecil = ${fmt(c.pm.total)} PM`], ['Pagu', `${fmt(c.pm.besar)} × ${rp(num(state.tarif.besar))} + ${fmt(c.pm.kecil)} × ${rp(num(state.tarif.kecil))} = ${rp(c.pagu)}`]];
      kv.forEach(([k, v]) => { doc.setFont('helvetica', 'bold'); doc.text(k, M, y); doc.setFont('helvetica', 'normal'); const ls = doc.splitTextToSize(String(v), CW - 34); doc.text(ls, M + 34, y); y += ls.length * 4 + 1; });
      y += 2;
      const rows = []; let no = 1;
      [['bahan', 'BAHAN BAKU'], ['bumbu', 'BUMBU & PELENGKAP']].forEach(([k, lbl]) => {
        const xs = c.rows.filter(x => (k === 'bahan' ? x.r.kat === 'bahan' : x.r.kat !== 'bahan') && x.r.nama);
        if (!xs.length) return;
        rows.push({ group: lbl });
        xs.forEach(({ r, c: x }) => {
          const dl = dasarLabel(r, r.dasar);
          const tk = (t, g) => ok(t) ? `${fmtA(t)} ${dl}${r.dasar !== 'gram' && g != null ? ` (≈${fmtA(g)} g)` : ''}` : '-';
          rows.push([no++, r.nama + (r.spek ? ` (${r.spek})` : ''), fmtQ(x.qty), r.sat, ok(x.harga) ? fmt(x.harga) : '-', x.total != null ? fmt(x.total) : '-', x.hPcs != null ? fmt(x.hPcs) : '-', tk(x.tB, x.gB), tk(x.tK, x.gK)]);
        });
      });
      table(rows);
      // ringkasan
      const sum = [['JUMLAH', rp(c.total)], ['PAGU', rp(c.pagu)], [c.total > c.pagu ? 'MELEBIHI PAGU' : 'SISA PAGU', rp(Math.abs(c.sisa))], ['Biaya per porsi besar', `${rp(c.rpB)} (anggaran ${rp(num(state.tarif.besar))})`], ['Biaya per porsi kecil', `${rp(c.rpK)} (anggaran ${rp(num(state.tarif.kecil))})`]];
      if (y + sum.length * 5.5 + 44 > 285) { doc.addPage(); y = M; }
      y += 2;
      sum.forEach(([k, v], i) => {
        doc.setFont('helvetica', i < 3 ? 'bold' : 'normal'); doc.setFontSize(8.5);
        if (i === 2 && c.total > c.pagu) doc.setTextColor(180, 35, 24);
        doc.rect(M + CW - 110, y, 60, 5.5); doc.rect(M + CW - 50, y, 50, 5.5);
        doc.text(k, M + CW - 108.8, y + 3.9); doc.text(v, M + CW - 1.2, y + 3.9, { align: 'right' }); doc.setTextColor(0); y += 5.5;
      });
      doc.setFont('helvetica', 'italic'); doc.setFontSize(7); y += 4;
      doc.text('Takaran per porsi = berat/jumlah beli sebelum dimasak. Biaya per porsi dibagi sesuai takaran porsi besar dan porsi kecil.', M, y); y += 7;
      // tanda tangan
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      const tgl = judulHari(day).split(', ')[1] || '';
      doc.text(`${state.kota ? state.kota + ', ' : ''}${tgl}`, W - M, y, { align: 'right' }); y += 5;
      const tw = CW / state.ttd.length;
      state.ttd.forEach((t, i) => { const cx = M + tw * i + tw / 2; doc.setFont('helvetica', 'bold'); doc.text(t.jabatan || '', cx, y, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.text(`(${t.nama || '                              '})`, cx, y + 20, { align: 'center' }); });
      y += 24;
    });
    if (days.length > 1) {
      doc.addPage(); page(`REKAP RAB ${state.periode || ''}`.trim());
      const rows = days.map(d => { const c = calcDay(d); return [judulHari(d), fmt(c.total), fmt(c.pagu), (c.sisa < 0 ? '-' : '') + fmt(Math.abs(c.sisa)), c.total > c.pagu ? 'MELEBIHI' : 'DALAM PAGU', rp(c.rpB), rp(c.rpK)]; });
      const T = days.reduce((a, d) => { const c = calcDay(d); a[0] += c.total; a[1] += c.pagu; return a; }, [0, 0]);
      const RC = [50, 24, 24, 24, 22, 21, 21].map(w => w * CW / 186);
      const hd = ['Hari', 'Total RAB', 'Pagu', 'Selisih', 'Status', 'Rp/porsi besar', 'Rp/porsi kecil'];
      const line = (vals, bold, fill) => { let x = M; doc.setFont('helvetica', bold ? 'bold' : 'normal'); if (fill) { doc.setTextColor(61, 50, 112); } vals.forEach((v, i) => { if (fill) doc.setFillColor(233, 225, 255); doc.rect(x, y, RC[i], 6.5, fill ? 'FD' : 'S'); doc.text(String(v), i ? x + RC[i] - 1.2 : x + 1.2, y + 4.4, { align: i ? 'right' : 'left' }); x += RC[i]; }); doc.setTextColor(0); y += 6.5; };
      doc.setFontSize(8.5); line(hd, true, true); rows.forEach(r => line(r)); line(['TOTAL', fmt(T[0]), fmt(T[1]), (T[1] - T[0] < 0 ? '-' : '') + fmt(Math.abs(T[1] - T[0])), T[0] > T[1] ? 'MELEBIHI' : 'DALAM PAGU', '', ''], true);
    }
    footer();
    return doc;
  }
  function unduhPdf(days) {
    const doc = pdfDoc(days); if (!doc) return;
    const name = days.length > 1 ? `RAB_${(state.periode || 'minggu').replace(/[^\w-]+/g, '_')}.pdf` : `RAB_${judulHari(days[0]).replace(/[^\w-]+/g, '_')}.pdf`;
    simpanFile(doc.output('blob'), name);
  }

  /* ---------- cadangan ---------- */
  function bindBackup() {
    $('#btnBackup').addEventListener('click', () => simpanFile(new Blob([JSON.stringify({ app: 'TakarRAB', v: 1, state }, null, 1)], { type: 'application/json' }), `TakarRAB_cadangan_${isoLocal(new Date())}.json`));
    $('#fRestore').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text()); const s = j && j.state;
        if (!s || s.v !== 1 || !Array.isArray(s.hari)) throw new Error('File bukan cadangan TakarRAB');
        askConfirm(`Ganti semua isian dengan cadangan (${s.hari.length} hari)?`, () => { state = s; save(); renderAll(); toast('Cadangan dipulihkan'); });
      } catch (err) { toast(err.message || 'File cadangan tidak bisa dibaca'); }
      e.target.value = '';
    });
  }

  /* ---------- render & init ---------- */
  function renderAll() {
    $('#fPeriode').value = state.periode || ''; $('#fKota').value = state.kota || '';
    $('#fTarifB').value = state.tarif.besar; $('#fTarifK').value = state.tarif.kecil;
    $('#fKop1').value = state.kop[0] || ''; $('#fKop2').value = state.kop[1] || ''; $('#fKop3').value = state.kop[2] || '';
    $('#periodeTxt').textContent = state.periode ? `Periode ${state.periode}` : 'Isi periode di bagian Identitas';
    renderPmHosts(); renderPagu(); renderDay(); renderSummary(); renderHarga(); renderTtd();
  }
  let LOGO = null;
  function muatLogo() {
    fetch('icon-192.png').then(r => r.ok ? r.blob() : null).then(b => { if (!b) return; const fr = new FileReader(); fr.onload = () => { LOGO = fr.result; }; fr.readAsDataURL(b); }).catch(() => { /* tanpa logo */ });
  }
  function pilihHari(id, gulir) { state.aktif = id; save(); renderDay(); renderSummary(); if (gulir) $('#step2').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function init() {
    state = load();
    document.body.insertAdjacentHTML('beforeend', `<datalist id="dlHarga"></datalist><datalist id="dlSat">${SATUAN.map(s => `<option value="${s}">`).join('')}</datalist>`);
    $$('[data-ic]').forEach(el => el.insertAdjacentHTML('afterbegin', ic(el.dataset.ic)));
    bindField('#fPeriode', () => state.periode, v => { state.periode = v; $('#periodeTxt').textContent = v ? `Periode ${v}` : 'Isi periode di bagian Identitas'; }, { caps: true });
    bindField('#fKota', () => state.kota, v => { state.kota = v; });
    bindField('#fTarifB', () => state.tarif.besar, v => { state.tarif.besar = v; renderPagu(); refreshRowsSoft(); });
    bindField('#fTarifK', () => state.tarif.kecil, v => { state.tarif.kecil = v; renderPagu(); refreshRowsSoft(); });
    ['#fKop1', '#fKop2', '#fKop3'].forEach((s, i) => bindField(s, () => state.kop[i], v => { state.kop[i] = v; }));
    bindPm($('#pmWeek'), () => state.pm);
    bindDay(); bindHarga(); bindImport(); bindBackup();
    $('#ttdTbl').addEventListener('input', e => { const c = e.target.closest('.ttd-row'); if (!c) return; state.ttd[+c.dataset.i][e.target.dataset.t] = e.target.value; save(); });
    document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('num')) { const v = e.target.value, f = v.replace(/[^\d.,]/g, ''); if (v !== f) e.target.value = f; } }, true);
    $('#dayTabs').addEventListener('click', e => {
      if (e.target.closest('#btnAddDay')) {
        const last = state.hari[state.hari.length - 1]; const d = new Date((last && last.tanggal ? last.tanggal : isoLocal(new Date())) + 'T00:00:00'); d.setDate(d.getDate() + 1);
        const day = { id: uid(), tanggal: isoLocal(d), menu: '', pmSendiri: false, pm: [], bahan: [] };
        state.hari.push(day); pilihHari(day.id); return;
      }
      const b = e.target.closest('[data-day]'); if (b) pilihHari(b.dataset.day);
    });
    $('#rekap').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) pilihHari(b.dataset.day, true); });
    $('#btnPdfDay').addEventListener('click', () => unduhPdf([dayById(state.aktif)]));
    $('#btnPdfWeek').addEventListener('click', () => unduhPdf(state.hari));
    $('#btnXls').addEventListener('click', () => unduhExcel().catch(err => toast('Excel gagal dibuat: ' + (err.message || err))));
    $('#btnNew').addEventListener('click', () => askConfirm('Mulai RAB baru? Semua hari dan bahan dikosongkan. Daftar harga, PM, kop, dan tanda tangan tetap.', () => {
      const k = kosong(); state.hari = k.hari; state.aktif = k.aktif; state.periode = ''; save(); renderAll();
    }));
    // menu samping: gulir ke bagian & tandai bagian yang sedang tampil
    const nav = $('#navBagian');
    nav.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; document.getElementById(b.dataset.go).scrollIntoView({ behavior: 'smooth', block: 'start' }); document.body.classList.remove('menu-buka'); });
    const secs = $$('[data-go]', nav).map(b => document.getElementById(b.dataset.go));
    const tandai = () => {
      let cur = secs[0];
      secs.forEach(s => { if (s.getBoundingClientRect().top < 140) cur = s; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = secs[secs.length - 1];
      $$('[data-go]', nav).forEach(b => b.classList.toggle('aktif', b.dataset.go === cur.id));
    };
    window.addEventListener('scroll', tandai, { passive: true }); tandai();
    $('#btnMenu').addEventListener('click', () => document.body.classList.toggle('menu-buka'));
    renderAll(); muatLogo();
  }
  window.TakarRAB = { calcDay, calcRow, pmOf, get state() { return state; } };
  init();
})();
