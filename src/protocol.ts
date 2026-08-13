export const LAB_PROTOCOL = 'gameplay-lab/v1' as const;

export type LabToGameMessage =
  | { protocol: typeof LAB_PROTOCOL; type: 'configure'; seed: number; slice: string; variant?: string }
  | { protocol: typeof LAB_PROTOCOL; type: 'command'; command: 'play' | 'pause' | 'reset' };

export type GameToLabMessage =
  | { protocol: typeof LAB_PROTOCOL; type: 'ready'; capabilities?: string[] }
  | { protocol: typeof LAB_PROTOCOL; type: 'status'; status: string; detail?: string }
  | { protocol: typeof LAB_PROTOCOL; type: 'metric'; name: string; value: number; unit?: string }
  | { protocol: typeof LAB_PROTOCOL; type: 'log'; level: 'info' | 'warn' | 'error'; message: string };

export type WithoutProtocol<T> = T extends unknown ? Omit<T, 'protocol'> : never;

const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const optionalString = (value: unknown): value is string | undefined => value === undefined || typeof value === 'string';
const stringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

export function isGameMessage(value: unknown): value is GameToLabMessage {
  if (!object(value) || value.protocol !== LAB_PROTOCOL) return false;
  if (value.type === 'ready') return value.capabilities === undefined || stringArray(value.capabilities);
  if (value.type === 'status') return typeof value.status === 'string' && optionalString(value.detail);
  if (value.type === 'metric') return typeof value.name === 'string' && typeof value.value === 'number' && Number.isFinite(value.value) && optionalString(value.unit);
  if (value.type === 'log') return ['info', 'warn', 'error'].includes(String(value.level)) && typeof value.message === 'string';
  return false;
}

export function createLabBridge(target: Window = window.parent, targetOrigin = new URL(document.referrer || window.location.href).origin) {
  const emit = (message: WithoutProtocol<GameToLabMessage>) =>
    target.postMessage({ protocol: LAB_PROTOCOL, ...message }, targetOrigin);
  return {
    ready: (capabilities?: string[]) => emit({ type: 'ready', capabilities }),
    status: (status: string, detail?: string) => emit({ type: 'status', status, detail }),
    metric: (name: string, value: number, unit?: string) => emit({ type: 'metric', name, value, unit }),
    log: (level: 'info' | 'warn' | 'error', message: string) => emit({ type: 'log', level, message }),
  };
}
