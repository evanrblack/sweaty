const timeRegExp = /^(?:(\d+):)?(\d+):(\d{2}(?:\.\d+)?)$/;

export function parseClipTime(value) {
  const timeStr = String(value).trim();
  const match = timeRegExp.exec(timeStr);
  if (match) {
    const hours = match[1] ? Number(match[1]) : 0;
    return hours * 3600 + Number(match[2]) * 60 + Number(match[3]);
  }
  return Number(timeStr);
}
