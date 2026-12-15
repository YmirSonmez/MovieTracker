export function schedule(time: string, first: number, second: number, now = new Date()) {
  const [hour, minute] = time.split(':').map(Number)
  const start = new Date(now)
  start.setHours(hour, minute, 0, 0)
  if (start < now) start.setDate(start.getDate() + 1)
  const next = new Date(+start + (first + 15) * 60000)
  return { start, next, end: new Date(+next + second * 60000) }
}

export function calendar(start: Date, end: Date, title: string) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const escaped = title.replace(/[\\,;]/g, '\\$&').replace(/[\r\n]+/g, ' ')
  // Fold without splitting UTF-8 characters.
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MovieTracker//TR',
    'BEGIN:VEVENT', 'UID:' + crypto.randomUUID() + '@movietracker',
    'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(start), 'DTEND:' + stamp(end),
    'SUMMARY:' + escaped, 'END:VEVENT', 'END:VCALENDAR', '']
  return lines.map(line => line.replace(/(.{18})(?=.)/gu, '$1\r\n ')).join('\r\n')
}
