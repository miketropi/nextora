const units = {
  days: 86400,
  hours: 3600,
  minutes: 60,
  seconds: 1,
} as const;

// Resolve an occurrence in the event's wall clock, including DST offset changes.
function weeklySchedule(zone: string) {
  const clock = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const wall = (date: number) => {
    const fields = Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(fields.year, fields.month - 1, fields.day, fields.hour, fields.minute);
  };
  const week = 7 * units.days * 1000;
  return (start: number, now: number) => {
    const reference = wall(start);
    const elapsedWeeks = Math.max(1, Math.floor((wall(now) - reference) / week));
    let local = reference + elapsedWeeks * week;
    for (;;) {
      // Check both offsets near a transition. A missing wall time skips that week.
      const before = local - units.days * 1000;
      const after = local + units.days * 1000;
      const candidates = [before, after]
        .map((probe) => local - (wall(probe) - probe))
        .filter((candidate) => wall(candidate) === local);
      const earliest = Math.min(...candidates);
      if (Number.isFinite(earliest) && earliest > now) return earliest;
      local += week;
    }
  };
}

function updateEventDate(timer: HTMLElement, start: number, zone: string) {
  const wrapper = timer.closest('.wp-block-nextora-upcoming-event');
  if (!wrapper) return;
  const locale = document.documentElement.lang || undefined;
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: zone, ...options });
  const date = wrapper.querySelector<HTMLTimeElement>('.nextora-upcoming-event__date');
  if (date) {
    date.dateTime = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(start);
    date.setAttribute('aria-label', format({ dateStyle: 'long' }).format(start));
    const day = date.querySelector('.nextora-upcoming-event__date-day');
    const month = date.querySelector('.nextora-upcoming-event__date-month');
    if (day) day.textContent = format({ day: 'numeric' }).format(start);
    if (month) month.textContent = format({ month: 'short' }).format(start);
  }
  const time = wrapper.querySelector<HTMLTimeElement>('.nextora-upcoming-event__meta time');
  if (time) {
    time.dateTime = new Date(start).toISOString();
    const cedarbrook = wrapper.classList.contains('nextora-upcoming-event--cedarbrook');
    const oldLabel = time.textContent?.trim().match(/^[^:]+: /)?.[0] || '';
    time.textContent = cedarbrook
      ? `${format({ weekday: 'short' }).format(start)} ${format({ day: 'numeric' }).format(start)} ${format({ month: 'short' }).format(start)}, ${format({ hour: 'numeric', minute: '2-digit' }).format(start)}`
      : oldLabel + format({ hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(start);
  }
}

function initCountdown(timer: HTMLElement) {
  let start = Number(timer.dataset.nextoraEventStart) * 1000;
  if (!Number.isFinite(start)) return;

  const zone = timer.dataset.eventWeeklyZone;
  let nextOccurrence: ReturnType<typeof weeklySchedule> | undefined;
  if (zone) {
    try {
      nextOccurrence = weeklySchedule(zone);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  const digits = Object.entries(units).map(([unit, duration]) => ({
    node: timer.querySelector<HTMLElement>(`[data-event-unit="${unit}"]`),
    duration,
  }));

  function update() {
    const now = Date.now();
    if (zone && nextOccurrence && start <= now) {
      start = nextOccurrence(start, now);
      updateEventDate(timer, start, zone);
    }
    const seconds = Math.max(0, Math.ceil((start - now) / 1000));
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
