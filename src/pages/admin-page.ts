export function getAdminPage(url: string, title: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Krioskium</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-900 text-white min-h-screen p-8">
  <div class="max-w-2xl mx-auto">
    <h1 class="text-4xl font-bold mb-2">📺 ${title}</h1>
    <p class="text-gray-500 text-sm mb-8">Krioskium Manager</p>

    <div class="bg-gray-800 rounded-lg p-6 mb-6">
      <h2 class="text-xl font-semibold mb-4">Status</h2>
      <div class="space-y-2">
        <p><span class="text-gray-400">URL:</span> <span class="font-mono">${url}</span></p>
        <p><span class="text-gray-400">System Uptime:</span> <span id="uptime">Loading...</span></p>
        <p><span class="text-gray-400">Kiosk Status:</span>
          <span id="kiosk-status" class="px-2 py-1 rounded text-sm font-medium">Loading...</span>
        </p>
        <p><span class="text-gray-400">Last Alive:</span> <span id="last-alive">-</span></p>
        <p><span class="text-gray-400">Screen:</span>
          <span id="screen-status" class="px-2 py-1 rounded text-sm font-medium">-</span>
        </p>
        <p>
          <span class="text-gray-400">Schedule:</span>
          <span id="schedule-summary" class="text-sm">-</span>
          <button onclick="toggleSchedulePanel()" id="schedule-toggle-btn"
            class="ml-2 text-xs text-blue-400 hover:text-blue-300 underline">configure</button>
        </p>
      </div>

      <div id="schedule-panel" class="hidden mt-4 pt-4 border-t border-gray-700">
        <div class="grid grid-cols-2 gap-4 mb-3">
          <div>
            <label class="block text-gray-400 text-sm mb-1">Auto ON</label>
            <input type="time" id="schedule-on" class="w-full px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label class="block text-gray-400 text-sm mb-1">Auto OFF</label>
            <input type="time" id="schedule-off" class="w-full px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:border-blue-500" />
          </div>
        </div>
        <div class="flex gap-3">
          <button onclick="saveSchedule()" class="bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-lg text-sm font-medium transition">
            Save
          </button>
          <button onclick="clearSchedule()" class="bg-gray-600 hover:bg-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium transition">
            Clear
          </button>
        </div>
        <p id="schedule-msg" class="text-sm mt-2 hidden"></p>
      </div>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <button onclick="restartKiosk()"
        class="bg-yellow-600 hover:bg-yellow-700 px-4 py-3 rounded-lg font-medium transition">
        Restart Browser
      </button>
      <button id="screen-toggle" onclick="toggleScreen()"
        class="bg-purple-600 hover:bg-purple-700 px-4 py-3 rounded-lg font-medium transition">
        Turn Off Screen
      </button>
      <button onclick="confirmReboot()"
        class="bg-red-600 hover:bg-red-700 px-4 py-3 rounded-lg font-medium transition">
        Reboot System
      </button>
      <button onclick="takeScreenshot()"
        class="bg-blue-600 hover:bg-blue-700 px-4 py-3 rounded-lg font-medium transition">
        Screenshot
      </button>
    </div>

    <div id="screenshot-container" class="hidden bg-gray-800 rounded-lg p-4">
      <div class="flex justify-between items-center mb-4">
        <h2 class="text-xl font-semibold">Screenshot</h2>
        <span id="screenshot-time" class="text-sm text-gray-400"></span>
      </div>
      <div id="screenshot-loading" class="hidden flex items-center justify-center py-20">
        <svg class="animate-spin h-8 w-8 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      </div>
      <img id="screenshot" class="w-full rounded border border-gray-700" />
    </div>

    <div id="confirm-dialog" class="hidden fixed inset-0 bg-black/50 flex items-center justify-center">
      <div class="bg-gray-800 p-6 rounded-lg max-w-md">
        <h3 class="text-xl font-bold mb-4">Confirm Reboot</h3>
        <p class="mb-6">Are you sure you want to reboot the system?</p>
        <div class="flex gap-4">
          <button onclick="doReboot()" class="flex-1 bg-red-600 hover:bg-red-700 px-4 py-2 rounded">
            Yes, Reboot
          </button>
          <button onclick="hideConfirm()" class="flex-1 bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded">
            Cancel
          </button>
        </div>
      </div>
    </div>
  </div>

  <script>
    async function fetchStatus() {
      try {
        const res = await fetch('/api/status');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();

        document.getElementById('uptime').textContent = data.systemUptime;

        const statusEl = document.getElementById('kiosk-status');
        statusEl.textContent = data.kioskStatus;
        statusEl.className = 'px-2 py-1 rounded text-sm font-medium ' +
          (data.kioskStatus === 'alive' ? 'bg-green-600' :
           data.kioskStatus === 'error' ? 'bg-red-600' : 'bg-yellow-600');

        const lastAlive = new Date(data.lastAlive);
        document.getElementById('last-alive').textContent = lastAlive.toLocaleTimeString();

        const screenStatusEl = document.getElementById('screen-status');
        const screenToggle = document.getElementById('screen-toggle');
        screenStatusEl.textContent = data.screenOn ? 'ON' : 'OFF';
        screenStatusEl.className = 'px-2 py-1 rounded text-sm font-medium ' +
          (data.screenOn ? 'bg-green-600' : 'bg-gray-600');
        screenToggle.textContent = data.screenOn ? 'Turn Off Screen' : 'Turn On Screen';
        screenIsOn = data.screenOn;
      } catch (e) {
        const statusEl = document.getElementById('kiosk-status');
        statusEl.textContent = 'disconnected';
        statusEl.className = 'px-2 py-1 rounded text-sm font-medium bg-red-600';
        document.getElementById('uptime').textContent = '-';
        document.getElementById('last-alive').textContent = '-';
      }
    }

    let screenIsOn = true;
    async function toggleScreen() {
      const endpoint = screenIsOn ? '/api/screen/off' : '/api/screen/on';
      await fetch(endpoint, { method: 'POST' });
      fetchStatus();
    }

    async function restartKiosk() {
      await fetch('/api/restart', { method: 'POST' });
      fetchStatus();
    }

    function confirmReboot() {
      document.getElementById('confirm-dialog').classList.remove('hidden');
    }

    function hideConfirm() {
      document.getElementById('confirm-dialog').classList.add('hidden');
    }

    async function doReboot() {
      hideConfirm();
      await fetch('/api/reboot', { method: 'POST' });
    }

    async function takeScreenshot() {
      const container = document.getElementById('screenshot-container');
      const img = document.getElementById('screenshot');
      const timeEl = document.getElementById('screenshot-time');
      const loading = document.getElementById('screenshot-loading');

      container.classList.remove('hidden');
      loading.classList.remove('hidden');
      img.classList.add('hidden');

      img.onload = () => {
        loading.classList.add('hidden');
        img.classList.remove('hidden');
        timeEl.textContent = new Date().toLocaleString();
      };
      img.onerror = () => {
        loading.classList.add('hidden');
        img.classList.remove('hidden');
        timeEl.textContent = 'Error';
      };

      img.src = '/api/screenshot?' + Date.now();
    }

    function updateScheduleSummary(screenOn, screenOff) {
      const el = document.getElementById('schedule-summary');
      if (!screenOn && !screenOff) {
        el.textContent = 'not configured';
        el.className = 'text-sm text-gray-500';
      } else {
        const parts = [];
        if (screenOn) parts.push('ON ' + screenOn);
        if (screenOff) parts.push('OFF ' + screenOff);
        el.textContent = parts.join(' / ');
        el.className = 'text-sm text-green-400';
      }
    }

    function toggleSchedulePanel() {
      const panel = document.getElementById('schedule-panel');
      const btn = document.getElementById('schedule-toggle-btn');
      const isHidden = panel.classList.contains('hidden');
      panel.classList.toggle('hidden');
      btn.textContent = isHidden ? 'hide' : 'configure';
    }

    async function loadSchedule() {
      try {
        const res = await fetch('/api/schedule');
        const data = await res.json();
        document.getElementById('schedule-on').value = data.screenOn || '';
        document.getElementById('schedule-off').value = data.screenOff || '';
        updateScheduleSummary(data.screenOn, data.screenOff);
      } catch {}
    }

    async function saveSchedule() {
      const screenOn = document.getElementById('schedule-on').value || null;
      const screenOff = document.getElementById('schedule-off').value || null;
      const msgEl = document.getElementById('schedule-msg');
      try {
        const res = await fetch('/api/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ screenOn, screenOff }),
        });
        const data = await res.json();
        if (data.ok) {
          updateScheduleSummary(data.schedule.screenOn, data.schedule.screenOff);
          msgEl.textContent = 'Saved';
          msgEl.className = 'text-sm mt-2 text-green-400';
        } else {
          msgEl.textContent = 'Error';
          msgEl.className = 'text-sm mt-2 text-red-400';
        }
        msgEl.classList.remove('hidden');
        setTimeout(() => msgEl.classList.add('hidden'), 3000);
      } catch {
        msgEl.textContent = 'Error';
        msgEl.className = 'text-sm mt-2 text-red-400';
        msgEl.classList.remove('hidden');
      }
    }

    async function clearSchedule() {
      document.getElementById('schedule-on').value = '';
      document.getElementById('schedule-off').value = '';
      await saveSchedule();
    }

    fetchStatus();
    loadSchedule();
    setInterval(fetchStatus, 2000);
  </script>
</body>
</html>`;
}
