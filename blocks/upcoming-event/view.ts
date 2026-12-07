const units = {
  days: 86400,
  hours: 3600,
  minutes: 60,
  seconds: 1,
} as const;

function initCountdown(timer: HTMLElement) {
  const start = Number(timer.dataset.nextoraEventStart) * 1000;
  if (!Number.isFinite(start)) return;

  const digits = Object.entries(units).map(([unit, duration]) => ({
    node: timer.querySelector<HTMLElement>(`[data-event-unit="${unit}"]`),
    duration,
  }));

  function update() {
    const seconds = Math.max(0, Math.ceil((start - Date.now()) / 1000));
    let remainder = seconds;
    for (const { node, duration } of digits) {
      const value = String(Math.floor(remainder / duration)).padStart(2, '0');
      if (node && node.textContent !== value) node.textContent = value;
      remainder %= duration;
    }

    if (seconds > 0) {
      window.setTimeout(update, 1000 - (Date.now() % 1000));
    }
  }

  update();
}

function init() {
  document.querySelectorAll<HTMLElement>('[data-nextora-event-start]').forEach(initCountdown);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
