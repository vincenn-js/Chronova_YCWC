ChroNova — FINAL DYNAMIC i18n FIX

IMPORTANT: This patch is for the project you are already running.
Replace ONLY these 3 files:
  i18n.js
  script.js
  chronova-ui.js

Do NOT replace CSS, worker.js, or index.html if your ID/EN switch already works.

After replacing:
1. Save all files.
2. Stop the local server.
3. Start it again.
4. Open localhost.
5. Hard refresh: Ctrl+Shift+R.
6. Click EN.

Verification marker:
Open DevTools Console and type:
  window.__CHRONOVA_I18N_PATCH_VERSION
It should return:
  FINAL-DYNAMIC-FIX-2026-08-18

This patch fixes legacy/dynamic Indonesian text that is written by innerHTML/textContent after the initial i18n pass. It also refreshes greeting, quests, schedule, level, alarms, Pomodoro, sidebar, and chat UI when language changes.
