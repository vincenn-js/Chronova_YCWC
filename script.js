/* =====================================================================
   CHRONOVA — script.js
   -----------------------------------------------------------------
   PHASE 1: SECURITY + STORAGE
   - API Key dikirim melalui Cloudflare Worker Proxy (worker.js)
   - Data tersimpan secara permanen di localStorage (chronova_v1_state)
   - Mendukung fondasi data Chronova (planned/actual duration, energy, analytics)
   ===================================================================== */

const CHRONOVA_WORKER_URL = "https://chronova-proxy.chronova-vincent.workers.dev/api/generate";
const GEMINI_MODEL = "gemini-3.5-flash";

const SYSTEM_PROMPT_PARSING = `Kamu adalah Nova, asisten manajemen waktu di aplikasi Chronova yang praktis, suportif, dan tidak menghakimi.
Saat diminta mem-parsing tugas, KELUARKAN HASIL DALAM FORMAT JSON VALID SAJA tanpa teks tambahan.
Jika input berisi beberapa tugas, keluarkan sebagai ARRAY JSON berisi objek-objek tugas.
Setiap objek tugas memiliki field: title, category, deadline (ISO 8601, acuan waktu sekarang diberikan di prompt), estimated_minutes (angka), priority (low/medium/high).
Jangan sertakan penjelasan, markdown, atau teks lain di luar JSON.`;

const SYSTEM_PROMPT_CHAT = `Kamu adalah Nova, AI companion di aplikasi Chronova. Kamu suportif, hangat, ringkas (maksimal 2 kalimat pendek),
tidak menghakimi, dan paham bahwa banyak user merasa overwhelmed atau kesulitan memulai (decision fatigue). Gunakan Bahasa Indonesia santai, sesekali emoji.
Jangan gunakan format JSON di sini, cukup teks natural singkat.`;

const SYSTEM_PROMPT_BREAKDOWN = `Kamu adalah Nova, asisten yang ahli memecah tugas besar yang bikin overwhelmed menjadi micro-steps kecil yang terasa ringan untuk dimulai.
KELUARKAN HASIL DALAM FORMAT JSON VALID SAJA tanpa teks tambahan: sebuah ARRAY berisi 3-6 string micro-step singkat (masing-masing terasa bisa selesai dalam 5-20 menit),
disusun berurutan dari langkah paling mudah/paling awal.`;

/* ---------------------- STATE & STORAGE (LOCALSTORAGE) ---------------------- */
const LEGACY_STORAGE_KEY = "timeagent_v2_state";
const STORAGE_KEY = "chronova_v1_state";

let state = {
  prefs: {
    activeStart: "07:00",
    activeEnd: "22:00",
    energyLevel: "medium", // Fondasi Energy-Aware Scheduling
    workerUrl: ""         // Opsional custom worker URL jika diset pengguna
  },
  tasks: [],
  alarms: [],
  xp: 0, level: 1, gems: 0,
  streak: 0, lastCompletionDate: null,
  badges: [],
  pomodoroSessions: 0,
  dailyMission: null,
  dailyQuests: null,     // {date, items:[{id,text,xp,done}]}
  chestOpenedDate: null,
  novaMoodOverride: null,
  analytics: {
    history: []          // Fondasi Personal Time Intelligence
  }
};

function loadState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    // Auto-migrasi dari sessionStorage atau localStorage kunci lama (TimeAgent v2)
    if (!raw) {
      const legacySession = sessionStorage.getItem(LEGACY_STORAGE_KEY);
      const legacyLocal = localStorage.getItem(LEGACY_STORAGE_KEY);
      raw = legacySession || legacyLocal;
      if (raw) {
        console.log("Migrasi data otomatis dari TimeAgent v2 ke Chronova localStorage...");
      }
    }

    if (raw) {
      const parsed = JSON.parse(raw);
      state = Object.assign(state, parsed);

      // Normalisasi & Fondasi Data Chronova untuk Tasks
      if (Array.isArray(state.tasks)) {
        state.tasks.forEach(t => {
          if (t.planned_minutes === undefined) t.planned_minutes = t.estimated_minutes || 60;
          if (t.actual_minutes === undefined) t.actual_minutes = t.status === 'done' ? (t.estimated_minutes || 60) : 0;
          if (t.completion_timestamp === undefined) t.completion_timestamp = t.status === 'done' ? (t.scheduledStart || new Date().toISOString()) : null;
          if (t.rescheduling_count === undefined) t.rescheduling_count = 0;
        });
      }

      // Normalisasi & Fondasi Data Chronova untuk Preferences
      if (!state.prefs) {
        state.prefs = { activeStart: "07:00", activeEnd: "22:00", energyLevel: "medium", workerUrl: "" };
      } else {
        if (!state.prefs.energyLevel) state.prefs.energyLevel = "medium";
      }

      // Normalisasi & Fondasi Analytics
      if (!state.analytics) {
        state.analytics = { history: [] };
      }
    }
  } catch (e) {
    console.warn("Gagal memuat state:", e);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Gagal menyimpan state ke localStorage:", e);
  }
}

/* ---------------------- UTIL ---------------------- */
function uid() { return Math.random().toString(36).slice(2, 10); }
function escapeHtml(str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }
function stripJsonFence(text) { return text.replace(/```json/gi, '').replace(/```/g, '').trim(); }
function fmtTime(d) { return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); }
function fmtDateShort(d) { return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }); }

function showToast(msg, isWarn) {
  const t = document.createElement('div');
  t.className = 'toast' + (isWarn ? ' warn' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => { t.remove(); }, 4200);
}
function showInAppNotif(title, body) {
  const wrap = document.getElementById('inAppNotifWrap');
  const el = document.createElement('div');
  el.className = 'notif-banner';
  el.innerHTML = `<b>${escapeHtml(title)}</b>${escapeHtml(body)}`;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 8000);
}

/* =====================================================================
   NOVA — companion engine (mood, speech, blink sudah lewat CSS)
   ===================================================================== */
const NOVA_MOOD_COLORS = {
  idle: ['#818CF8', '#6366F1'],
  happy: ['#34D399', '#10B981'],
  focused: ['#6366F1', '#4F46E5'],
  concerned: ['#FBBF24', '#F59E0B'],
  alarm: ['#F43F5E', '#E11D48'],
  sleepy: ['#B8B5D6', '#A5B0F5'],
};
const NOVA_MOUTHS = {
  idle: "M 40 70 Q 50 78 60 70",
  happy: "M 38 68 Q 50 84 62 68",
  focused: "M 42 72 L 58 72",
  concerned: "M 40 74 Q 50 66 60 74",
  alarm: "M 40 72 Q 50 64 60 72",
  sleepy: "M 42 71 Q 50 74 58 71",
};
let novaSpeechTimer = null;
function setNovaMood(mood) {
  const colors = NOVA_MOOD_COLORS[mood] || NOVA_MOOD_COLORS.idle;
  document.documentElement.style.setProperty('--nova-color', colors[0]);
  document.documentElement.style.setProperty('--nova-color-2', colors[1]);
  const mouth = document.getElementById('novaMouthPath');
  if (mouth) mouth.setAttribute('d', NOVA_MOUTHS[mood] || NOVA_MOUTHS.idle);
  const btn = document.getElementById('novaBtn');
  if (btn) btn.classList.toggle('mood-alarm', mood === 'alarm');
}
function novaSay(text, mood) {
  if (mood) setNovaMood(mood);
  const bubble = document.getElementById('novaSpeech');
  if (!bubble) return;
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(novaSpeechTimer);
  novaSpeechTimer = setTimeout(() => bubble.classList.remove('show'), 5200);
}
function novaCelebrateBadge() {
  const b = document.getElementById('novaBtn');
  if (!b) return;
  const badge = document.createElement('div');
  badge.className = 'nova-xp-badge show';
  badge.textContent = '+';
  b.appendChild(badge);
  setTimeout(() => badge.remove(), 900);
}

const NOVA_IDLE_LINES = [
  "Butuh bantuan mecah tugas jadi lebih kecil? Tinggal bilang aja 🙂",
  "Kamu nggak harus rapi sempurna hari ini, cukup satu langkah kecil dulu.",
  "Aku di sini kalau kamu mulai ngerasa keteteran ya.",
  "Sudah minum air belum? Fokus itu butuh badan yang nyaman juga 💧",
];
function novaIdleChatter() {
  const speech = document.getElementById('novaSpeech');
  if (speech && speech.classList.contains('show')) return;
  if (state.tasks.length === 0) return;
  const line = NOVA_IDLE_LINES[Math.floor(Math.random() * NOVA_IDLE_LINES.length)];
  novaSay(line, 'idle');
}

const legacyNovaButton = document.getElementById('novaBtn');
if (legacyNovaButton) {
  legacyNovaButton.addEventListener('click', async () => {
    const overdue = state.tasks.filter(t => t.status === 'late').length;
    const pendingBig = state.tasks.find(t => t.status !== 'done' && (t.estimated_minutes || 0) >= 90);
    if (overdue > 0) {
      novaSay(`Ada ${overdue} tugas yang telat. Yuk pelan-pelan kita susun ulang, gapapa kok 🙂`, 'concerned');
      return;
    }
    if (pendingBig) {
      novaSay(`"${pendingBig.title}" kelihatan besar ya. Mau aku bantu pecah jadi langkah-langkah kecil?`, 'idle');
      return;
    }
    try {
      const line = await generateNaturalText("Beri satu kalimat semangat singkat dan hangat untuk user yang baru saja klik ikon companion-mu, tanpa basa-basi panjang.");
      novaSay(line.trim().slice(0, 140), 'happy');
    } catch (e) {
      novaSay("Aku di sini buat nemenin kamu fokus, satu langkah kecil dulu aja 🙂", 'idle');
    }
  });
}

// ============================================================
// GEMINI API CALLS VIA CLOUDFLARE WORKER
// ============================================================

async function callGeminiProxy(payload) {
  const endpoint =
    (state.prefs && state.prefs.workerUrl)
      ? state.prefs.workerUrl
      : CHRONOVA_WORKER_URL;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        payload: payload
      })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("Chronova Worker Error:", data);

      if (
        data?.error === "GEMINI_API_KEY_NOT_CONFIGURED" ||
        String(data?.error || "").includes("GEMINI_API_KEY")
      ) {
        throw new Error("WORKER_KEY_MISSING");
      }

      throw new Error(
        data?.message ||
        data?.error ||
        `Worker API error (${res.status})`
      );
    }

    return data;

  } catch (error) {
    console.error("Chronova AI Proxy Error:", error);
    throw error;
  }
}

async function generateNaturalText(userPrompt) {
  const payload = {
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT_CHAT }] },
    generationConfig: { temperature: 0.7 }
  };
  const data = await callGeminiProxy(payload);
  return (data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '').trim();
}

async function parseTaskFromText(userText) {
  const promptText = `Waktu sekarang: ${new Date().toISOString()}\nUser request: "${userText}"`;
  const payload = {
    contents: [{ role: "user", parts: [{ text: promptText }] }],
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT_PARSING }] },
    generationConfig: { temperature: 0.2 }
  };
  const data = await callGeminiProxy(payload);
  const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  let parsed = JSON.parse(stripJsonFence(rawText));
  if (!Array.isArray(parsed)) parsed = parsed ? [parsed] : [];
  return parsed;
}

async function parseTaskFromImage(base64Data, mimeType) {
  const promptText = `Waktu sekarang: ${new Date().toISOString()}\nEkstrak semua tugas dari gambar ini sesuai instruksi.`;
  const payload = {
    contents: [{
      role: "user",
      parts: [
        { inlineData: { mimeType: mimeType || "image/jpeg", data: base64Data } },
        { text: promptText }
      ]
    }],
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT_PARSING }] },
    generationConfig: { temperature: 0.2 }
  };
  const data = await callGeminiProxy(payload);
  const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  let parsed = JSON.parse(stripJsonFence(rawText));
  if (!Array.isArray(parsed)) parsed = parsed ? [parsed] : [];
  return parsed;
}

  // FITUR BARU: pecah tugas besar (boss) jadi micro-steps -> mengatasi decision fatigue
  async function breakdownTaskIntoSteps(task) {
    const promptText = `Tugas: "${task.title}" (kategori: ${task.category}, estimasi total: ${task.estimated_minutes} menit). Pecah jadi micro-steps.`;
    const payload = {
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT_BREAKDOWN }] },
      generationConfig: { temperature: 0.4 }
    };
    const data = await callGeminiProxy(payload);
    const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
    let parsed = JSON.parse(stripJsonFence(rawText));
    if (!Array.isArray(parsed)) parsed = [];
    return parsed;
  }

  function handleApiError(err) {
    console.error(err);
    if (String(err.message).includes("WORKER_UNREACHABLE")) {
      showToast("🌐 Proxy Cloudflare Worker belum di-deploy / tidak dapat dijangkau.", true);
      novaSay("Aku belum bisa terhubung ke server Cloudflare Worker proxy nih 🌐", 'concerned');
    } else if (String(err.message).includes("WORKER_KEY_MISSING") || String(err.message).includes("API_KEY")) {
      showToast("🔑 Secret GEMINI_API_KEY di Cloudflare Worker belum diset.", true);
      novaSay("API key rahasia di Cloudflare Worker proxy belum diset nih 🔑", 'concerned');
    } else {
      showToast("Ups, Nova belum bisa memproses ini via Worker. Coba lagi ya!", true);
      novaSay("Hmm, ada gangguan pas aku memproses. Coba sekali lagi ya 🙏", 'concerned');
    }
  }

  /* ---------------------- ONBOARDING ---------------------- */
  function initOnboarding() {
    const modal = document.getElementById('onboardModal');
    if (state.prefs) { modal.hidden = true; return; }
    modal.hidden = false;
    document.getElementById('onboardSaveBtn').addEventListener('click', () => {
      const start = document.getElementById('activeStart').value || "07:00";
      const end = document.getElementById('activeEnd').value || "22:00";
      state.prefs = { activeStart: start, activeEnd: end };
      saveState();
      modal.hidden = true;
      novaSay("Siap! Jam aktifmu udah aku ingat. Yuk mulai tambah tugas pertama 🙂", 'happy');
    });
  }

  /* ---------------------- INPUT TUGAS (TEKS) ---------------------- */
  const taskInput = document.getElementById('taskInput');
  const sendBtn = document.getElementById('sendBtn');
  const thinkingRow = document.getElementById('thinkingRow');
  const previewZone = document.getElementById('previewZone');

  taskInput.addEventListener('input', () => {
    taskInput.style.height = 'auto';
    taskInput.style.height = Math.min(taskInput.scrollHeight, 120) + 'px';
  });
  taskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitTaskText(); } });
  sendBtn.addEventListener('click', submitTaskText);
  document.querySelectorAll('.chip-example').forEach(chip => {
    chip.addEventListener('click', () => { taskInput.value = chip.textContent; submitTaskText(); });
  });

  async function submitTaskText() {
    const text = taskInput.value.trim();
    if (!text) return;
    setThinking(true); sendBtn.disabled = true;
    setNovaMood('focused');
    try {
      const parsedTasks = await parseTaskFromText(text);
      renderPreviewCards(parsedTasks);
      taskInput.value = ''; taskInput.style.height = 'auto';
      novaSay("Sudah aku baca! Cek dulu detailnya sebelum aku jadwalkan ya 👇", 'happy');
    } catch (err) { handleApiError(err); }
    finally { setThinking(false); sendBtn.disabled = false; }
  }
  function setThinking(on) { thinkingRow.classList.toggle('show', on); }

  /* ---------------------- PREVIEW / KONFIRMASI KARTU ---------------------- */
  function renderPreviewCards(parsedTasks) {
    parsedTasks.forEach(pt => {
      const wrap = document.createElement('div');
      wrap.className = 'preview-card';
      let deadlineLocal = '';
      try { const d = new Date(pt.deadline); if (!isNaN(d)) deadlineLocal = toDatetimeLocalValue(d); } catch (e) { }
      const isBig = (pt.estimated_minutes || 0) >= 90;

      wrap.innerHTML = `
      ${isBig ? `<div class="boss-flag">👹 Ini kelihatan berat — akan ditandai sebagai "Boss Task" biar bisa dipecah jadi micro-steps</div>` : ''}
      <div class="pf-title">✨ Tugas terdeteksi — cek dulu sebelum disimpan</div>
      <div class="preview-fields">
        <label>Judul<input type="text" class="pf-field" data-field="title" value="${escapeHtml(pt.title || '')}"></label>
        <label>Kategori<input type="text" class="pf-field" data-field="category" value="${escapeHtml(pt.category || 'Umum')}"></label>
        <label>Deadline<input type="datetime-local" class="pf-field" data-field="deadline" value="${deadlineLocal}"></label>
        <label>Estimasi (menit)<input type="number" class="pf-field" data-field="estimated_minutes" value="${pt.estimated_minutes || 60}" min="5" step="5"></label>
        <label>Prioritas
          <select class="pf-field" data-field="priority">
            <option value="low" ${pt.priority === 'low' ? 'selected' : ''}>Rendah</option>
            <option value="medium" ${(!pt.priority || pt.priority === 'medium') ? 'selected' : ''}>Sedang</option>
            <option value="high" ${pt.priority === 'high' ? 'selected' : ''}>Tinggi</option>
          </select>
        </label>
      </div>
      <div class="preview-actions">
        <button class="btn-small btn-confirm">✓ Simpan & Jadwalkan</button>
        <button class="btn-small btn-discard">✕ Buang</button>
      </div>
    `;
      previewZone.appendChild(wrap);

      wrap.querySelector('.btn-confirm').addEventListener('click', () => {
        const fields = {};
        wrap.querySelectorAll('.pf-field').forEach(f => { fields[f.dataset.field] = f.value; });
        const deadlineDate = fields.deadline ? new Date(fields.deadline) : null;
        const estMin = parseInt(fields.estimated_minutes) || 60;
        const newTask = {
          id: uid(), title: fields.title || 'Tugas tanpa judul', category: fields.category || 'Umum',
          deadline: deadlineDate ? deadlineDate.toISOString() : null,
          estimated_minutes: estMin,
          planned_minutes: estMin,
          actual_minutes: 0,
          completion_timestamp: null,
          rescheduling_count: 0,
          priority: fields.priority || 'medium',
          status: 'pending', scheduledStart: null, remindersSent: [],
          isBoss: estMin >= 90, microsteps: null, bossDefeated: 0
        };
        state.tasks.push(newTask);
        saveState();
        wrap.remove();
        autoScheduleTasks();
        renderTimeline();
        updateQuests();
        novaSay(`"${newTask.title}" masuk jadwal! ${newTask.isBoss ? 'Ini boss task, klik "Pecah Jadi Langkah" ya.' : 'Semangat mengerjakannya 💪'}`, 'happy');
      });
      wrap.querySelector('.btn-discard').addEventListener('click', () => wrap.remove());
    });
  }
  function toDatetimeLocalValue(d) {
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /* ---------------------- SCAN FOTO (VISION) ---------------------- */
  const scanBtn = document.getElementById('scanBtn');
  const scanModal = document.getElementById('scanModal');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const scanPreviewImg = document.getElementById('scanPreviewImg');
  const scanSubmitBtn = document.getElementById('scanSubmitBtn');
  let pendingImageBase64 = null, pendingImageMime = null;

  scanBtn.addEventListener('click', () => { scanModal.hidden = false; });
  document.getElementById('scanCloseBtn').addEventListener('click', () => { scanModal.hidden = true; resetScanModal(); });
  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    pendingImageMime = file.type;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      pendingImageBase64 = result.split(',')[1];
      scanPreviewImg.src = result; scanPreviewImg.style.display = 'block';
      scanSubmitBtn.style.display = 'block';
    };
    reader.readAsDataURL(file);
  });
  function resetScanModal() {
    pendingImageBase64 = null; pendingImageMime = null;
    scanPreviewImg.style.display = 'none'; scanPreviewImg.src = '';
    scanSubmitBtn.style.display = 'none'; fileInput.value = '';
  }
  scanSubmitBtn.addEventListener('click', async () => {
    if (!pendingImageBase64) return;
    scanSubmitBtn.textContent = 'Memproses...'; scanSubmitBtn.disabled = true;
    try {
      const parsedTasks = await parseTaskFromImage(pendingImageBase64, pendingImageMime);
      renderPreviewCards(parsedTasks);
      scanModal.hidden = true; resetScanModal();
      novaSay(`${parsedTasks.length} tugas kebaca dari foto! Cek dulu ya sebelum aku jadwalkan.`, 'happy');
    } catch (err) { handleApiError(err); }
    finally { scanSubmitBtn.textContent = 'Ekstrak Tugas dari Foto'; scanSubmitBtn.disabled = false; }
  });

  /* ---------------------- AUTO-SCHEDULE ---------------------- */
  function autoScheduleTasks() {
    if (!state.prefs) return;
    const now = new Date();
    const [startH, startM] = state.prefs.activeStart.split(':').map(Number);
    const [endH, endM] = state.prefs.activeEnd.split(':').map(Number);
    const priorityWeight = { high: 0, medium: 1, low: 2 };
    const unscheduled = state.tasks.filter(t => t.status === 'pending' || t.status === 'scheduled')
      .sort((a, b) => {
        const pw = priorityWeight[a.priority] - priorityWeight[b.priority];
        if (pw !== 0) return pw;
        const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const db = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return da - db;
      });

    let cursor = new Date(now); cursor.setSeconds(0, 0);
    cursor.setMinutes(Math.ceil(cursor.getMinutes() / 15) * 15);
    const activeStartToday = new Date(now); activeStartToday.setHours(startH, startM, 0, 0);
    const activeEndToday = new Date(now); activeEndToday.setHours(endH, endM, 0, 0);
    if (cursor < activeStartToday) cursor = new Date(activeStartToday);
    if (cursor >= activeEndToday) { cursor = new Date(activeStartToday); cursor.setDate(cursor.getDate() + 1); }
    let dayEndCursor = new Date(cursor); dayEndCursor.setHours(endH, endM, 0, 0);
    if (dayEndCursor <= cursor) dayEndCursor.setDate(dayEndCursor.getDate() + 1);

    unscheduled.forEach(task => {
      const duration = task.estimated_minutes || 30;
      let taskStart = new Date(cursor);
      let taskEnd = new Date(taskStart.getTime() + duration * 60000);
      if (taskEnd > dayEndCursor) {
        taskStart = new Date(taskStart); taskStart.setDate(taskStart.getDate() + 1); taskStart.setHours(startH, startM, 0, 0);
        taskEnd = new Date(taskStart.getTime() + duration * 60000);
        dayEndCursor = new Date(taskStart); dayEndCursor.setHours(endH, endM, 0, 0);
      }
      task.scheduledStart = taskStart.toISOString();
      task.status = 'scheduled';
      cursor = new Date(taskEnd.getTime() + 10 * 60000);
    });
    saveState();
  }

  /* ---------------------- RENDER TIMELINE ---------------------- */
  function renderTimeline() {
    const scrollEl = document.getElementById('timelineScroll');
    const activeTasks = state.tasks.filter(t => t.status !== 'discarded');
    if (activeTasks.length === 0) {
      scrollEl.innerHTML = `<div class="empty-timeline"><div class="big">🌤️</div><b>Jadwal masih kosong</b><small>Tambahkan tugas pertamamu lewat kolom di atas, Nova akan otomatis menyusun jadwalnya.</small></div>`;
      return;
    }
    checkLateTasks();
    const [startH] = state.prefs ? state.prefs.activeStart.split(':').map(Number) : [7];
    const [endH] = state.prefs ? state.prefs.activeEnd.split(':').map(Number) : [22];
    const now = new Date();
    let html = '';
    for (let h = Math.min(startH, 6); h <= Math.max(endH, 23); h++) {
      const isSleep = h < startH || h >= endH;
      const isNow = h === now.getHours();
      const tasksThisHour = activeTasks.filter(t => {
        if (!t.scheduledStart) return false;
        const d = new Date(t.scheduledStart);
        return d.getHours() === h && d.toDateString() === now.toDateString();
      }).sort((a, b) => new Date(a.scheduledStart) - new Date(b.scheduledStart));
      html += `<div class="hour-row ${isSleep ? 'sleep' : ''} ${isNow ? 'now' : ''}"><div class="h-label">${String(h).padStart(2, '0')}:00</div><div class="h-track">`;
      tasksThisHour.forEach(t => { html += renderTaskCard(t); });
      html += `</div></div>`;
    }
    const futureTasks = activeTasks.filter(t => t.scheduledStart && new Date(t.scheduledStart).toDateString() !== now.toDateString())
      .sort((a, b) => new Date(a.scheduledStart) - new Date(b.scheduledStart));
    if (futureTasks.length) {
      html += `<div style="margin:14px 0 6px; font-size:12px; font-weight:700; color:var(--ink-500);">Hari berikutnya</div>`;
      futureTasks.forEach(t => { html += renderTaskCard(t, true); });
    }
    scrollEl.innerHTML = html;
    bindTaskCardEvents();
    const nowRow = scrollEl.querySelector('.hour-row.now');
    if (nowRow) nowRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function renderTaskCard(t, showDate) {
    const d = t.scheduledStart ? new Date(t.scheduledStart) : null;
    const isDone = t.status === 'done';
    const isLate = t.status === 'late';
    const prioLabel = { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' }[t.priority] || 'Sedang';
    const bossPct = t.isBoss && t.microsteps ? Math.round((t.bossDefeated / t.microsteps.length) * 100) : 0;

    let microstepsHtml = '';
    if (t.isBoss && t.microsteps) {
      microstepsHtml = `<div class="boss-health"><span style="width:${bossPct}%"></span></div><div class="microstep-list">`;
      t.microsteps.forEach((step, idx) => {
        microstepsHtml += `<label class="microstep-item ${step.done ? 'checked' : ''}"><input type="checkbox" data-task-id="${t.id}" data-step-idx="${idx}" ${step.done ? 'checked' : ''}><span>${escapeHtml(step.text)}</span></label>`;
      });
      microstepsHtml += `</div>`;
    }

    return `
    <div class="task-card ${isDone ? 'done' : ''} ${isLate ? 'late' : ''} ${t.isBoss ? 'boss' : ''}" data-priority="${t.priority}" data-id="${t.id}" draggable="true">
      <div class="t-top">
        <div>
          <div class="t-title">${t.isBoss ? '👹 ' : ''}${escapeHtml(t.title)}</div>
          <div class="t-meta">
            ${d ? `<span>${showDate ? fmtDateShort(d) + ' · ' : ''}${fmtTime(d)}</span>` : ''}
            <span>${t.estimated_minutes || 30} mnt</span>
            <span class="t-badge">${escapeHtml(t.category || 'Umum')}</span>
            <span class="t-badge">${prioLabel}</span>
          </div>
        </div>
      </div>
      ${microstepsHtml}
      ${!isDone ? `
      <div class="t-actions">
        <button class="t-btn primary" data-action="focus">▶ Mulai Fokus</button>
        <button class="t-btn done-btn" data-action="done">✓ Selesai</button>
        ${t.isBoss && !t.microsteps ? `<button class="t-btn boss-btn" data-action="breakdown">🧩 Pecah Jadi Langkah</button>` : ''}
        <button class="t-btn" data-action="delete">Hapus</button>
      </div>` : `<div class="t-actions"><span class="t-badge" style="background:var(--mint-50); color:#0E6B4E;">Selesai ✓</span></div>`}
    </div>
  `;
  }

  function bindTaskCardEvents() {
    document.querySelectorAll('.task-card').forEach(card => {
      const id = card.dataset.id;
      card.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const action = btn.dataset.action;
          if (action === 'done') markTaskDone(id);
          if (action === 'delete') deleteTask(id);
          if (action === 'focus') startPomodoroForTask(id);
          if (action === 'breakdown') doBreakdown(id, btn);
        });
      });
      card.querySelectorAll('.microstep-item input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', () => toggleMicrostep(cb.dataset.taskId, parseInt(cb.dataset.stepIdx), cb.checked));
      });
      card.addEventListener('dragstart', () => card.classList.add('dragging'));
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
    });
    const scrollEl = document.getElementById('timelineScroll');
    scrollEl.querySelectorAll('.h-track').forEach(track => {
      track.addEventListener('dragover', e => e.preventDefault());
      track.addEventListener('drop', e => {
        e.preventDefault();
        const dragging = document.querySelector('.dragging'); if (!dragging) return;
        const id = dragging.dataset.id;
        const hourRow = track.closest('.hour-row');
        const hour = parseInt(hourRow.querySelector('.h-label').textContent.split(':')[0]);
        const task = state.tasks.find(t => t.id === id);
        if (task) {
          const d = task.scheduledStart ? new Date(task.scheduledStart) : new Date();
          d.setHours(hour, 0, 0, 0);
          task.scheduledStart = d.toISOString();
          saveState(); renderTimeline();
          showInAppNotif("Digeser manual", `"${task.title}" dipindah ke jam ${String(hour).padStart(2, '0')}:00.`);
        }
      });
    });
  }

  async function doBreakdown(taskId, btnEl) {
    const task = state.tasks.find(t => t.id === taskId); if (!task) return;
    btnEl.textContent = 'Memecah...'; btnEl.disabled = true;
    novaSay(`Oke, aku bantu pecah "${task.title}" jadi langkah-langkah kecil ya...`, 'focused');
    try {
      const steps = await breakdownTaskIntoSteps(task);
      task.microsteps = steps.map(s => ({ text: s, done: false }));
      task.bossDefeated = 0;
      saveState(); renderTimeline();
      novaSay(`Sudah! Ada ${task.microsteps.length} langkah kecil. Mulai dari yang paling atas aja dulu 🙂`, 'happy');
    } catch (err) { handleApiError(err); }
    finally { if (btnEl) { btnEl.textContent = '🧩 Pecah Jadi Langkah'; btnEl.disabled = false; } }
  }

  function toggleMicrostep(taskId, idx, checked) {
    const task = state.tasks.find(t => t.id === taskId); if (!task || !task.microsteps) return;
    task.microsteps[idx].done = checked;
    task.bossDefeated = task.microsteps.filter(s => s.done).length;
    saveState();
    if (checked) {
      awardXP(5);
      if (task.bossDefeated === task.microsteps.length) {
        burstConfetti();
        novaSay(`Boss "${task.title}" berhasil dikalahkan! 🎉 Semua langkah kecil selesai.`, 'happy');
        markTaskDone(taskId, true);
        return;
      } else {
        novaSay("Satu langkah lagi kelar! Terus lanjut, pelan-pelan aja 💪", 'happy');
      }
    }
    renderTimeline();
  }

  function markTaskDone(id, skipRender) {
    const task = state.tasks.find(t => t.id === id); if (!task) return;
    task.status = 'done';
    task.actual_minutes = task.planned_minutes || task.estimated_minutes || 60;
    task.completion_timestamp = new Date().toISOString();

    // Fondasi Data Chronova Analytics
    if (state.analytics && Array.isArray(state.analytics.history)) {
      state.analytics.history.push({
        taskId: task.id,
        plannedMin: task.planned_minutes || task.estimated_minutes || 60,
        actualMin: task.actual_minutes,
        rescheduleCount: task.rescheduling_count || 0,
        completedAt: task.completion_timestamp
      });
      if (state.analytics.history.length > 100) state.analytics.history.shift();
    }

    const onTime = task.deadline ? (new Date() <= new Date(task.deadline)) : true;
    awardXP(onTime ? 15 : 5);
    awardGems(onTime ? 3 : 1);
    if (onTime) bumpStreak();
    saveState();
    if (!skipRender) renderTimeline();
    updateQuests();
    if (onTime) burstConfetti(24);
    novaSay(onTime ? "Mantap, selesai tepat waktu! 🎉" : "Selesai juga, itu tetap progres yang berharga 👏", 'happy');
  }
  function deleteTask(id) { state.tasks = state.tasks.filter(t => t.id !== id); saveState(); renderTimeline(); }

  function checkLateTasks() {
    const now = new Date();
    let foundLate = false;
    state.tasks.forEach(t => {
      if (t.status === 'scheduled' && t.deadline && new Date(t.deadline) < now) { t.status = 'late'; foundLate = true; }
    });
    document.getElementById('reflowBanner').classList.toggle('show', foundLate);
    if (foundLate) { saveState(); setNovaMood('concerned'); }
  }
  document.getElementById('reflowBtn').addEventListener('click', doReflow);
  document.getElementById('reflowConfirmBtn').addEventListener('click', doReflow);
  function doReflow() {
    state.tasks.forEach(t => { if (t.status === 'late') t.status = 'pending'; });
    autoScheduleTasks(); renderTimeline();
    document.getElementById('reflowBanner').classList.remove('show');
    novaSay("Sudah aku susun ulang sisa hari ini. Kita mulai lagi pelan-pelan ya 🙂", 'happy');
  }

  /* ---------------------- GAMIFIKASI: XP, LEVEL, GEMS, STREAK ---------------------- */
  const LEVELS = [
    { min: 0, title: "Pemula Rapi" }, { min: 100, title: "Penyusun Handal" },
    { min: 250, title: "Master Deadline" }, { min: 500, title: "Legenda Fokus" },
  ];
  function awardXP(amount) {
    state.xp += amount;
    const prevLevel = state.level;
    const newLevel = computeLevel(state.xp);
    state.level = newLevel.index;
    saveState(); updatePointsAndLevel(); novaCelebrateBadge();
    if (newLevel.index > prevLevel) {
      state.badges.push(newLevel.title); saveState();
      burstConfetti(40);
      novaSay(`Level up! Sekarang kamu "${newLevel.title}" 🎉`, 'happy');
    }
  }
  function awardGems(amount) { state.gems += amount; saveState(); document.getElementById('gemCount').textContent = state.gems; }
  function computeLevel(xp) {
    let idx = 1, title = LEVELS[0].title;
    LEVELS.forEach((lv, i) => { if (xp >= lv.min) { idx = i + 1; title = lv.title; } });
    return { index: idx, title };
  }
  function bumpStreak() {
    const today = new Date().toDateString();
    if (state.lastCompletionDate === today) return;
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    state.streak = (state.lastCompletionDate === yesterday) ? state.streak + 1 : 1;
    state.lastCompletionDate = today;
    saveState(); updatePointsAndLevel();
  }
  function updatePointsAndLevel() {
    const lv = computeLevel(state.xp);
    document.getElementById('levelNum').textContent = lv.index;
    document.getElementById('levelTitle').textContent = lv.title;
    document.getElementById('xpText').textContent = `${state.xp} XP`;
    document.getElementById('streakCount').textContent = state.streak;
    document.getElementById('gemCount').textContent = state.gems;
    const currentMin = LEVELS[lv.index - 1]?.min ?? 0;
    const nextMin = LEVELS[lv.index]?.min ?? (currentMin + 200);
    const pct = Math.min(100, Math.round(((state.xp - currentMin) / (nextMin - currentMin)) * 360));
    document.getElementById('xpRing').style.setProperty('--xp-deg', pct + 'deg');
    const badgeRow = document.getElementById('badgeRow');
    badgeRow.innerHTML = [...new Set(state.badges)].map(b => `<span class="badge-pill">🏅 ${escapeHtml(b)}</span>`).join('');
  }

  /* ---------------------- QUEST HARIAN (misi + daftar quest) ---------------------- */
  function updateQuests() {
    const todayStr = new Date().toDateString();
    const todayTasks = state.tasks.filter(t => t.scheduledStart && new Date(t.scheduledStart).toDateString() === todayStr);
    const doneToday = todayTasks.filter(t => t.status === 'done').length;

    if (!state.dailyMission || state.dailyMission.date !== todayStr) {
      const target = Math.max(1, Math.min(3, todayTasks.length || 1));
      state.dailyMission = { date: todayStr, text: `Selesaikan ${target} tugas hari ini 💪`, target, progress: 0, rewarded: false };
    }
    state.dailyMission.progress = Math.min(state.dailyMission.target, doneToday);

    if (!state.dailyQuests || state.dailyQuests.date !== todayStr) {
      state.dailyQuests = {
        date: todayStr, items: [
          { id: 'q1', text: 'Selesaikan 1 tugas apapun', xp: 10, type: 'done1', done: false },
          { id: 'q2', text: 'Jalankan 1 sesi Pomodoro penuh', xp: 10, type: 'pomo1', done: false },
          { id: 'q3', text: 'Cek jadwal hari ini di pagi hari', xp: 5, type: 'checkin', done: false },
        ]
      };
    }
    const q1 = state.dailyQuests.items.find(q => q.id === 'q1'); if (q1 && !q1.done && doneToday >= 1) q1.done = true;
    const q2 = state.dailyQuests.items.find(q => q.id === 'q2'); if (q2 && !q2.done && state.pomodoroSessions >= 1) q2.done = true;
    const qc = state.dailyQuests.items.find(q => q.id === 'checkin'); // placeholder guard

    saveState();

    document.getElementById('missionText').textContent = state.dailyMission.text;
    document.getElementById('missionProgressBar').style.width = Math.round((state.dailyMission.progress / state.dailyMission.target) * 100) + '%';
    if (state.dailyMission.progress >= state.dailyMission.target && !state.dailyMission.rewarded) {
      state.dailyMission.rewarded = true; saveState();
      awardXP(20); awardGems(5);
      burstConfetti(50);
      novaSay("Misi utama hari ini kelar! Bonus 20 XP + 5 Gem buat kamu 🎁", 'happy');
    }

    const questList = document.getElementById('questList');
    questList.innerHTML = state.dailyQuests.items.map(q => `
    <div class="quest-item ${q.done ? 'done' : ''}">
      <span class="q-icon">${q.done ? '✅' : '▫️'}</span><span>${escapeHtml(q.text)}</span>
      <span class="q-xp">+${q.xp} XP</span>
    </div>`).join('');

    state.dailyQuests.items.forEach(q => {
      if (q.done && !q.rewarded) {
        q.rewarded = true; awardXP(q.xp); saveState();
      }
    });

    // chest availability
    const chestCard = document.getElementById('chestCard');
    const chestOpened = state.chestOpenedDate === todayStr;
    chestCard.classList.toggle('opened', chestOpened);
    chestCard.querySelector('.chest-txt small').textContent = chestOpened ? 'Sudah dibuka hari ini — balik lagi besok!' : 'Buka untuk hadiah XP & Gem kejutan';
  }

  document.getElementById('chestCard').addEventListener('click', openDailyChest);
  function openDailyChest() {
    const todayStr = new Date().toDateString();
    if (state.chestOpenedDate === todayStr) { novaSay("Peti hari ini udah dibuka, balik lagi besok ya 🙂", 'idle'); return; }
    const modal = document.getElementById('chestModal');
    const zone = document.getElementById('chestRevealZone');
    zone.innerHTML = `<div class="big-emoji">🎁</div><h3>Membuka peti...</h3><p>Sabar sebentar ya!</p>`;
    modal.hidden = false;
    setTimeout(() => {
      const xpReward = 10 + Math.floor(Math.random() * 30);
      const gemReward = 2 + Math.floor(Math.random() * 8);
      state.chestOpenedDate = todayStr;
      saveState();
      awardXP(xpReward); awardGems(gemReward);
      burstConfetti(60);
      zone.innerHTML = `<div class="big-emoji">✨</div><h3>+${xpReward} XP & +${gemReward} Gem!</h3><p>Konsistensi kecilmu hari ini terbayar 🎉</p>`;
      updateQuests();
      novaSay("Selamat! Peti harianmu berisi hadiah bagus 🎁", 'happy');
    }, 900);
  }
  document.getElementById('chestCloseBtn').addEventListener('click', () => { document.getElementById('chestModal').hidden = true; });

  /* ---------------------- CONFETTI ---------------------- */
  function burstConfetti(count) {
    count = count || 30;
    const layer = document.getElementById('confettiLayer');
    const colors = ['#818CF8', '#34D399', '#FBBF24', '#FB7185', '#6366F1'];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      const size = 6 + Math.random() * 6;
      piece.style.width = size + 'px';
      piece.style.height = (size * 0.4) + 'px';
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      piece.style.transform = `rotate(${Math.random() * 360}deg)`;
      layer.appendChild(piece);
      setTimeout(() => piece.remove(), 3400);
    }
  }

  /* ---------------------- POMODORO ---------------------- */
  let pomoInterval = null, pomoRemaining = 25 * 60, pomoMode = 'focus', pomoActiveTaskId = null;
  function startPomodoroForTask(id) {
    pomoActiveTaskId = id;
    const task = state.tasks.find(t => t.id === id);
    document.getElementById('pomoTaskLabel').textContent = task ? `Fokus untuk: "${task.title}"` : '';
    document.getElementById('pomoStartBtn').click();
    document.getElementById('pomoRing').scrollIntoView({ behavior: 'smooth', block: 'center' });
    novaSay("Aku temenin fokus 25 menit ya. Kamu pasti bisa 💪", 'focused');
  }
  function updatePomoDisplay() {
    const m = Math.floor(pomoRemaining / 60), s = pomoRemaining % 60;
    document.getElementById('pomoTime').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    document.getElementById('pomoMode').textContent = pomoMode === 'focus' ? 'Fokus' : 'Istirahat';
    const total = pomoMode === 'focus' ? 25 * 60 : 5 * 60;
    document.getElementById('pomoRing').style.setProperty('--pomo-deg', Math.round(((total - pomoRemaining) / total) * 360) + 'deg');
  }
  document.getElementById('pomoStartBtn').addEventListener('click', () => {
    if (pomoInterval) return;
    setNovaMood('focused');
    pomoInterval = setInterval(() => {
      pomoRemaining--;
      if (pomoRemaining <= 0) {
        clearInterval(pomoInterval); pomoInterval = null;
        if (pomoMode === 'focus') {
          state.pomodoroSessions += 1; awardXP(10); awardGems(1); saveState();
          document.getElementById('pomoSessionsCount').textContent = state.pomodoroSessions;
          updateQuests();
          playAlarmBeep(2);
          novaSay("Sesi fokus selesai! Waktunya istirahat 5 menit 🍅", 'happy');
          pomoMode = 'break'; pomoRemaining = 5 * 60;
        } else {
          novaSay("Istirahat selesai, siap lanjut fokus lagi?", 'idle');
          pomoMode = 'focus'; pomoRemaining = 25 * 60;
        }
        updatePomoDisplay(); return;
      }
      updatePomoDisplay();
    }, 1000);
  });
  document.getElementById('pomoStopBtn').addEventListener('click', () => {
    clearInterval(pomoInterval); pomoInterval = null;
    pomoMode = 'focus'; pomoRemaining = 25 * 60;
    setNovaMood('idle');
    updatePomoDisplay();
  });

  /* =====================================================================
     SISTEM ALARM — visual + suara (Web Audio, tanpa file eksternal)
     ===================================================================== */
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    return audioCtx;
  }
  function playAlarmBeep(times) {
    times = times || 1;
    try {
      const ctx = getAudioCtx();
      let t = ctx.currentTime;
      for (let i = 0; i < times; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.28, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.3);
        t += 0.38;
      }
    } catch (e) { console.warn("Audio tidak tersedia:", e); }
  }
  let alarmLoopInterval = null;
  function startAlarmSound() {
    playAlarmBeep(2);
    alarmLoopInterval = setInterval(() => playAlarmBeep(2), 1500);
  }
  function stopAlarmSound() {
    clearInterval(alarmLoopInterval); alarmLoopInterval = null;
  }

  function renderAlarmList() {
    const zone = document.getElementById('alarmListZone');
    if (!state.alarms.length) {
      zone.innerHTML = `<p class="report-empty">Belum ada alarm. Tambahkan di bawah.</p>`;
      return;
    }
    zone.innerHTML = state.alarms.map(a => `
    <div class="alarm-list-item">
      <b>${escapeHtml(a.time)}</b>
      <span class="al-label">${escapeHtml(a.label || 'Alarm')}</span>
      <button data-alarm-id="${a.id}">Hapus</button>
    </div>`).join('');
    zone.querySelectorAll('button[data-alarm-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.alarms = state.alarms.filter(a => a.id !== btn.dataset.alarmId);
        saveState(); renderAlarmList();
      });
    });
  }
  document.getElementById('openAlarmModalBtn').addEventListener('click', () => {
    document.getElementById('alarmModal').hidden = false;
    renderAlarmList();
  });
  document.getElementById('alarmCloseBtn').addEventListener('click', () => { document.getElementById('alarmModal').hidden = true; });
  document.getElementById('addAlarmBtn').addEventListener('click', () => {
    const time = document.getElementById('newAlarmTime').value;
    const label = document.getElementById('newAlarmLabel').value.trim();
    if (!time) { showToast("Pilih jam alarmnya dulu ya.", true); return; }
    state.alarms.push({ id: uid(), time, label: label || 'Alarm', firedForDate: null });
    saveState(); renderAlarmList();
    document.getElementById('newAlarmTime').value = ''; document.getElementById('newAlarmLabel').value = '';
    novaSay(`Oke, alarm "${label || 'Alarm'}" jam ${time} sudah aku catat ⏰`, 'happy');
  });

  function checkAlarms() {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const todayStr = now.toDateString();
    state.alarms.forEach(a => {
      if (a.time === hhmm && a.firedForDate !== todayStr) {
        a.firedForDate = todayStr;
        saveState();
        ringAlarm(a);
      }
    });
  }
  let currentRingingAlarm = null;
  function ringAlarm(alarm) {
    currentRingingAlarm = alarm;
    document.getElementById('alarmRingLabel').textContent = alarm.label || 'Alarm';
    document.getElementById('alarmRingSub').textContent = 'Nova mengingatkanmu — yuk bergerak!';
    document.getElementById('alarmOverlay').classList.add('show');
    setNovaMood('alarm');
    startAlarmSound();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('TimeAgent — Alarm', { body: alarm.label || 'Waktunya!' });
    }
  }
  document.getElementById('alarmStopBtn').addEventListener('click', () => {
    document.getElementById('alarmOverlay').classList.remove('show');
    stopAlarmSound(); setNovaMood('idle');
    novaSay("Alarm dimatikan. Semangat lanjut aktivitasnya!", 'happy');
    currentRingingAlarm = null;
  });
  document.getElementById('alarmSnoozeBtn').addEventListener('click', () => {
    document.getElementById('alarmOverlay').classList.remove('show');
    stopAlarmSound(); setNovaMood('idle');
    if (currentRingingAlarm) {
      const snoozeTime = new Date(Date.now() + 5 * 60000);
      currentRingingAlarm.time = `${String(snoozeTime.getHours()).padStart(2, '0')}:${String(snoozeTime.getMinutes()).padStart(2, '0')}`;
      currentRingingAlarm.firedForDate = null;
      saveState();
    }
    novaSay("Oke, aku tunda 5 menit lagi ya ⏰", 'idle');
    currentRingingAlarm = null;
  });

  /* ---------------------- NOTIFIKASI / PENGINGAT DEADLINE ---------------------- */
  function requestNotifPermission() {
    if ('Notification' in window && Notification.permission === 'default') { Notification.requestPermission(); }
  }
  function sendReminder(task, stage) {
    const stageLabel = { h3: 'H-3', h1: 'H-1', hari_h: 'Hari ini', jam1: '1 jam lagi' }[stage];
    const tones = {
      h3: `Yuk mulai dicicil~ 😊 "${task.title}" deadline-nya masih ${stageLabel}.`,
      h1: `Besok deadline "${task.title}" lho — sisihkan waktu hari ini ya 🙂`,
      hari_h: `Hari ini deadline "${task.title}"! Semangat menyelesaikannya 💪`,
      jam1: `⏰ Waktunya hampir habis untuk "${task.title}", ayo selesaikan!`
    };
    const body = tones[stage];
    if ('Notification' in window && Notification.permission === 'granted') { new Notification('TimeAgent', { body }); }
    else { showInAppNotif(`Pengingat · ${stageLabel}`, body); }
    novaSay(body, stage === 'jam1' ? 'concerned' : 'idle');
    task.remindersSent = task.remindersSent || [];
    task.remindersSent.push(stage);
    saveState();
  }
  function checkReminders() {
    const now = new Date();
    state.tasks.forEach(task => {
      if (!task.deadline || task.status === 'done') return;
      const deadline = new Date(task.deadline);
      const diffHours = (deadline - now) / 3600000;
      const sent = task.remindersSent || [];
      if (diffHours <= 72 && diffHours > 24 && !sent.includes('h3')) sendReminder(task, 'h3');
      else if (diffHours <= 24 && diffHours > 1 && !sent.includes('h1') && deadline.toDateString() !== now.toDateString()) sendReminder(task, 'h1');
      else if (diffHours <= 24 && diffHours > 1 && deadline.toDateString() === now.toDateString() && !sent.includes('hari_h')) sendReminder(task, 'hari_h');
      else if (diffHours <= 1 && diffHours > 0 && !sent.includes('jam1')) sendReminder(task, 'jam1');
    });
  }

  /* ---------------------- LAPORAN RINGKASAN MINGGUAN ---------------------- */
  document.getElementById('reportBtn').addEventListener('click', generateWeeklyReport);
  async function generateWeeklyReport() {
    const zone = document.getElementById('reportZone');
    zone.innerHTML = `<div class="thinking-row show"><div class="dots"><span></span><span></span><span></span></div>Nova sedang merangkum...</div>`;
    const doneTasks = state.tasks.filter(t => t.status === 'done');
    const lateTasks = state.tasks.filter(t => t.status === 'late');
    const categoryCount = {};
    doneTasks.forEach(t => { categoryCount[t.category] = (categoryCount[t.category] || 0) + 1; });
    const topCategory = Object.entries(categoryCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
    const summaryPromptData = `Data progres user minggu ini:
- Tugas selesai: ${doneTasks.length}
- Tugas terlambat: ${lateTasks.length}
- Sesi pomodoro selesai: ${state.pomodoroSessions}
- Streak saat ini: ${state.streak} hari
- Kategori tugas terbanyak: ${topCategory}
Tulis 1-2 kalimat saran perbaikan pola waktu yang personal dan suportif (bukan menghakimi), dalam Bahasa Indonesia yang hangat.`;
    let advice = '';
    try { advice = await generateNaturalText(summaryPromptData); }
    catch (err) {
      advice = 'Terus konsisten ya, setiap langkah kecil tetap dihitung! 🌱';
      if (String(err.message).includes('API_KEY_MISSING')) showToast("🔑 API key belum diisi, saran ditampilkan versi default.", true);
    }
    zone.innerHTML = `
    <div class="report-stats">
      <div class="stat-box"><b>${doneTasks.length}</b><span>Tugas selesai</span></div>
      <div class="stat-box"><b>${lateTasks.length}</b><span>Tugas terlambat</span></div>
      <div class="stat-box"><b>${state.pomodoroSessions}</b><span>Sesi fokus</span></div>
      <div class="stat-box"><b>${state.streak}</b><span>Hari beruntun</span></div>
    </div>
    <div class="report-note">💡 ${escapeHtml(advice.trim())}</div>`;
    novaSay("Ringkasan mingguanmu udah siap, cek di panel kanan ya 📊", 'happy');
  }

  /* ---------------------- INIT ---------------------- */
  function updateGreeting() {
    const h = new Date().getHours();
    const el = document.getElementById('greeting');
    if (h < 11) el.textContent = 'Pagi! Aku Nova 🕒✨';
    else if (h < 15) el.textContent = 'Siang! Aku Nova 🕒⭐';
    else if (h < 18) el.textContent = 'Sore! Aku Nova 🕒🌌';
    else el.textContent = 'Malam! Aku Nova 🕒🚀';
    if (h >= 23 || h < 5) setNovaMood('sleepy');
  }

  function init() {
    loadState();
    updateGreeting();
    initOnboarding();
    requestNotifPermission();
    autoScheduleTasks();
    renderTimeline();
    updatePointsAndLevel();
    updateQuests();
    updatePomoDisplay();
    renderAlarmList();
    setNovaMood('idle');

    setTimeout(() => novaSay("Halo! Aku Nova 👋 Cerita dong, apa yang mau kamu kerjakan hari ini?", 'happy'), 900);

    setInterval(() => { checkReminders(); checkLateTasks(); checkAlarms(); }, 20000);
    setInterval(novaIdleChatter, 45000);
    checkReminders();
    checkAlarms();
  }

init();