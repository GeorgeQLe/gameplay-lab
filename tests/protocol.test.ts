import { describe, expect, it, vi } from 'vitest';
import { LAB_PROTOCOL, createLabBridge, isGameMessage } from '../src/protocol';

describe('gameplay lab protocol', () => {
  it('validates complete payload shapes', () => {
    expect(isGameMessage({ protocol: LAB_PROTOCOL, type: 'metric', name: 'checks', value: 3 })).toBe(true);
    expect(isGameMessage({ protocol: LAB_PROTOCOL, type: 'metric', name: 'checks', value: '3' })).toBe(false);
    expect(isGameMessage({ protocol: LAB_PROTOCOL, type: 'ready', capabilities: [3] })).toBe(false);
  });

  it('sends only to the supplied origin', () => {
    const postMessage = vi.fn();
    const bridge = createLabBridge({ postMessage } as unknown as Window, 'https://lab.example');
    bridge.status('ready', 'fixture loaded');
    expect(postMessage).toHaveBeenCalledWith({ protocol: LAB_PROTOCOL, type: 'status', status: 'ready', detail: 'fixture loaded' }, 'https://lab.example');
  });
});
