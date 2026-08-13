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

export function isGameMessage(value: unknown): value is GameToLabMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<GameToLabMessage>;
  return message.protocol === LAB_PROTOCOL && ['ready', 'status', 'metric', 'log'].includes(message.type ?? '');
}

export function createLabBridge(target: Window = window.parent) {
  const emit = (message: WithoutProtocol<GameToLabMessage>) =>
    target.postMessage({ protocol: LAB_PROTOCOL, ...message }, '*');
  return {
    ready: (capabilities?: string[]) => emit({ type: 'ready', capabilities }),
    status: (status: string, detail?: string) => emit({ type: 'status', status, detail }),
    metric: (name: string, value: number, unit?: string) => emit({ type: 'metric', name, value, unit }),
    log: (level: 'info' | 'warn' | 'error', message: string) => emit({ type: 'log', level, message }),
  };
}
