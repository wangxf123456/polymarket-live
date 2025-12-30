export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  } else {
    return `${seconds}s`;
  }
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString();
}

export function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString();
}

export function getTimeRemaining(startTime: number, durationMs: number): number {
  const elapsed = Date.now() - startTime;
  return Math.max(0, durationMs - elapsed);
}

export function isTimeExpired(startTime: number, durationMs: number): boolean {
  return getTimeRemaining(startTime, durationMs) === 0;
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function createTimeout(callback: () => void, ms: number): NodeJS.Timeout {
  return setTimeout(callback, ms);
}

export function createInterval(callback: () => void, ms: number): NodeJS.Timer {
  return setInterval(callback, ms);
}

export function now(): number {
  return Date.now();
}

export function addMinutes(timestamp: number, minutes: number): number {
  return timestamp + (minutes * 60 * 1000);
}

export function subtractMinutes(timestamp: number, minutes: number): number {
  return timestamp - (minutes * 60 * 1000);
}