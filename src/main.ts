import './style.css';
import manifestSource from '#gameplay-lab-config';
import { reviewIdentity, validateManifest } from './manifest';
import { caseKey, labUrl, launchUrl, routeToCase } from './router';
import { LAB_PROTOCOL, isGameMessage, type GameToLabMessage, type LabToGameMessage, type WithoutProtocol } from './protocol';
import { LabStore } from './storage';
import type { LabRun, LabVerdict, SliceRecord } from './types';

const manifest = validateManifest(manifestSource);
const active = routeToCase(manifest, new URLSearchParams(location.search));
const activeKey = caseKey(active);
const identity = await reviewIdentity(manifest);
const store = new LabStore(manifest.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), undefined, active.seed, identity);
let record = store.read(activeKey, active.slice.checks);
// A slice can send metrics every frame. A run keeps the most recent events, so
// that one long session does not use up the browser's storage.
const MAX_RUN_EVENTS = 5000;
const eventTranscript: GameToLabMessage[] = [];
let droppedEvents = 0;
const connectedCapabilities = new Set<string>();

const app = document.querySelector<HTMLElement>('#app')!;
const frameUrl = launchUrl(active);

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[character]!);
}

function download(name: string, value: unknown): void {
  const href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  URL.revokeObjectURL(href);
}

function aiBrief(): string {
  const variant = active.variant ? ` / ${active.variant.title}` : '';
  return [
    `# Gameplay slice: ${active.slice.title}${variant}`,
    '',
    active.variant?.description ?? active.slice.description,
    '',
    `Reproduction: ${location.origin}${labUrl(active.slice, active.variant, active.seed)}`,
    `Build: ${identity.build ?? 'unknown'}`,
    `Content: ${identity.contentRevision ?? 'unknown'}`,
    `Manifest SHA-256: ${identity.manifestSha256 ?? 'unavailable'}`,
    `Seed: ${active.seed}`,
    `Verdict: ${record.verdict}`,
    '',
    '## Acceptance checks',
    ...active.slice.checks.map((check) => `- [${record.checks[check.id] ? 'x' : ' '}] ${check.text}`),
    '',
    '## Field note',
    record.note || '(none yet)',
    '',
    'Change only this gameplay slice. Preserve the seed and acceptance checks. Explain the implementation variant, then provide the smallest test that distinguishes it from the current behavior.',
  ].join('\n');
}

function navMarkup(): string {
  return manifest.slices.map((slice, index) => {
    const variants = slice.variants?.map((variant) => {
      const selected = active.slice.id === slice.id && active.variant?.id === variant.id;
      return `<a class="variant-link ${selected ? 'active' : ''}" href="${labUrl(slice, variant, active.seed)}">${escapeHtml(variant.title)}</a>`;
    }).join('') ?? '';
    const selected = active.slice.id === slice.id && !active.variant;
    return `<section class="nav-group ${active.slice.id === slice.id ? 'open' : ''}">
      <a class="slice-link ${selected ? 'active' : ''}" href="${labUrl(slice, undefined, active.seed)}">
        <span>${String(index + 1).padStart(2, '0')}</span><span><small>${escapeHtml(slice.group)}</small><b>${escapeHtml(slice.title)}</b></span><i>↗</i>
      </a>${variants ? `<div class="variant-nav">${variants}</div>` : ''}
    </section>`;
  }).join('');
}

app.innerHTML = `
  <aside class="sidebar">
    <header><a href="/" class="brand"><strong>GL</strong><span><b>${escapeHtml(manifest.name)}</b><small>isolated gameplay workbench</small></span></a>
      <div class="build"><i></i>${escapeHtml(manifest.build ?? 'local build')}</div>
      ${store.transient ? '<p role="status">Incomplete build identity. Save a run or export before leaving this page. Drafts are temporary.</p>' : ''}
    </header>
    <div class="run-progress"><span>PLAYTEST RUN</span><b>${String(manifest.slices.indexOf(active.slice) + 1).padStart(2, '0')} / ${String(manifest.slices.length).padStart(2, '0')}</b></div>
    <nav aria-label="Gameplay slices">${navMarkup()}</nav>
    <footer><button data-export>EXPORT RUN</button><a href="https://github.com/GeorgeQLe/gameplay-lab" target="_blank" rel="noreferrer">OPEN SOURCE</a></footer>
  </aside>
  <main>
    <div class="stage-toolbar">
      <div><span class="connection-dot"></span><b data-status>LOADING SLICE</b><small data-detail>${escapeHtml(new URL(frameUrl).pathname)}</small></div>
      <label>SEED <input data-seed type="number" min="0" step="1" value="${active.seed}"></label>
      <button data-command="pause">PAUSE</button><button data-command="play">PLAY</button><button data-command="reset">RESET</button>
      <a class="external" href="${escapeHtml(frameUrl)}" target="_blank" rel="noreferrer" title="Open slice without the lab shell">↗</a>
    </div>
    <iframe class="game-frame" title="${escapeHtml(active.slice.title)} gameplay slice" src="${escapeHtml(frameUrl)}" allow="gamepad; fullscreen; autoplay" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-downloads"></iframe>
    <section class="telemetry" aria-label="Live slice telemetry"><div data-events><p>Waiting for optional gameplay-lab/v1 events…</p></div></section>
  </main>
  <section class="brief" data-verdict="${record.verdict}">
    <div class="brief-top"><span>${escapeHtml(active.slice.group)} · ${escapeHtml(activeKey)}</span><button data-collapse aria-expanded="true" aria-label="Collapse verification brief">−</button></div>
    <h1>${escapeHtml(active.variant?.title ?? active.slice.title)}</h1>
    <p>${escapeHtml(active.variant?.description ?? active.slice.description)}</p>
    ${active.slice.instructions?.length ? `<ol>${active.slice.instructions.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>` : ''}
    <div class="checks">${active.slice.checks.map((check) => `<label><input type="checkbox" data-check="${escapeHtml(check.id)}" ${record.checks[check.id] ? 'checked' : ''}><i></i><span>${escapeHtml(check.text)}</span></label>`).join('')}</div>
    <div class="verdict"><span>VERDICT</span><div>${(['pass', 'issue', 'untested'] as LabVerdict[]).map((value) => `<button data-verdict="${value}" class="${record.verdict === value ? 'selected' : ''}">${value === 'issue' ? 'FLAG ISSUE' : value.toUpperCase()}</button>`).join('')}</div></div>
    <label class="note"><span>FIELD NOTE</span><textarea rows="3" placeholder="Capture a repro, observation, or next change…">${escapeHtml(record.note)}</textarea></label>
    <p class="storage-warning" role="alert" data-storage-warning></p>
    <button class="ai-brief" data-mobile-export>EXPORT RUN</button>
    <button class="ai-brief" data-save-run>SAVE IMMUTABLE RUN</button>
    <button class="ai-brief" data-ai>COPY AI HANDOFF</button>
  </section>`;

const frame = document.querySelector<HTMLIFrameElement>('.game-frame')!;
const brief = document.querySelector<HTMLElement>('.brief')!;
const status = document.querySelector<HTMLElement>('[data-status]')!;
const detail = document.querySelector<HTMLElement>('[data-detail]')!;
const events = document.querySelector<HTMLElement>('[data-events]')!;

const storageWarning = document.querySelector<HTMLElement>('[data-storage-warning]')!;

function showStorageState(): void {
  const text = store.hasUnsavedWork
    ? 'Browser storage is full or blocked. This work exists only in this page: use Export run before you leave or reload it.'
    : '';
  if (storageWarning.textContent !== text) storageWarning.textContent = text;
}

function persist(): void {
  record = store.write(activeKey, { verdict: record.verdict, checks: record.checks, note: record.note });
  showStorageState();
}

function send(message: WithoutProtocol<LabToGameMessage>): void {
  frame.contentWindow?.postMessage({ protocol: LAB_PROTOCOL, ...message }, new URL(frameUrl).origin);
}

function addEvent(message: GameToLabMessage): void {
  eventTranscript.push(structuredClone(message));
  if (eventTranscript.length > MAX_RUN_EVENTS) {
    eventTranscript.shift();
    droppedEvents += 1;
  }
  const row = document.createElement('p');
  row.dataset.type = message.type;
  if (message.type === 'metric') row.textContent = `${message.name.toUpperCase()}  ${message.value}${message.unit ?? ''}`;
  if (message.type === 'log') row.textContent = `${message.level.toUpperCase()}  ${message.message}`;
  if (message.type === 'status') row.textContent = `${message.status.toUpperCase()}  ${message.detail ?? ''}`;
  if (message.type === 'ready') row.textContent = `READY  ${(message.capabilities ?? []).join(' · ')}`;
  events.prepend(row);
  while (events.children.length > 12) events.lastElementChild?.remove();
}

frame.addEventListener('load', () => {
  status.textContent = 'SLICE LOADED';
  detail.textContent = active.variant?.title ?? active.slice.title;
  send({ type: 'configure', seed: active.seed, slice: active.slice.id, variant: active.variant?.id });
});

window.addEventListener('message', (event) => {
  if (event.source !== frame.contentWindow || event.origin !== new URL(frameUrl).origin || !isGameMessage(event.data)) return;
  addEvent(event.data);
  if (event.data.type === 'ready') {
    connectedCapabilities.clear();
    for (const capability of event.data.capabilities ?? []) connectedCapabilities.add(capability);
    status.textContent = 'CONNECTED';
    document.querySelector('.connection-dot')?.classList.add('connected');
  } else if (event.data.type === 'status') {
    status.textContent = event.data.status.toUpperCase();
    detail.textContent = event.data.detail ?? '';
  }
});

document.querySelectorAll<HTMLButtonElement>('[data-command]').forEach((button) => {
  button.addEventListener('click', () => {
    const command = button.dataset.command as 'play' | 'pause' | 'reset';
    if (command === 'reset' && !connectedCapabilities.has('reset')) frame.src = frame.src;
    else send({ type: 'command', command });
  });
});

document.querySelector<HTMLInputElement>('[data-seed]')!.addEventListener('change', (event) => {
  const input = event.currentTarget as HTMLInputElement;
  const seed = input.valueAsNumber;
  if (Number.isSafeInteger(seed) && seed >= 0) location.href = labUrl(active.slice, active.variant, seed);
  else input.value = String(active.seed);
});

document.querySelectorAll<HTMLInputElement>('[data-check]').forEach((checkbox) => {
  checkbox.addEventListener('change', () => {
    record.checks[checkbox.dataset.check!] = checkbox.checked;
    persist();
  });
});

document.querySelectorAll<HTMLButtonElement>('button[data-verdict]').forEach((button) => {
  button.addEventListener('click', () => {
    record.verdict = button.dataset.verdict as LabVerdict;
    brief.dataset.verdict = record.verdict;
    document.querySelectorAll('button[data-verdict]').forEach((candidate) => candidate.classList.toggle('selected', candidate === button));
    persist();
  });
});

document.querySelector<HTMLTextAreaElement>('.note textarea')!.addEventListener('input', (event) => {
  record.note = (event.currentTarget as HTMLTextAreaElement).value;
  persist();
});

document.querySelector<HTMLButtonElement>('[data-collapse]')!.addEventListener('click', (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const collapsed = brief.classList.toggle('collapsed');
  button.textContent = collapsed ? '+' : '−';
  button.ariaExpanded = String(!collapsed);
  button.ariaLabel = collapsed ? 'Expand verification brief' : 'Collapse verification brief';
});

function exportRun(): void {
  download(`gameplay-lab-${new Date().toISOString().slice(0, 10)}.json`, store.export(manifest));
}
document.querySelectorAll('[data-export], [data-mobile-export]').forEach((button) => {
  button.addEventListener('click', exportRun);
});

document.querySelector<HTMLButtonElement>('[data-save-run]')!.addEventListener('click', (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const run: LabRun = {
    schemaVersion: 1,
    id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    savedAt: new Date().toISOString(),
    sliceId: active.slice.id,
    variantId: active.variant?.id,
    seed: active.seed,
    verdict: record.verdict,
    checks: structuredClone(record.checks),
    note: record.note,
    events: structuredClone(eventTranscript),
    ...(droppedEvents > 0 && { droppedEvents }),
  };
  try {
    button.textContent = store.saveRun(run) ? 'RUN SAVED' : 'NOT SAVED — EXPORT RUN';
    showStorageState();
  } catch (error) {
    button.textContent = 'NOT SAVED';
    storageWarning.textContent = error instanceof Error ? error.message : String(error);
  }
  window.setTimeout(() => { button.textContent = 'SAVE IMMUTABLE RUN'; }, 1800);
});

document.querySelector<HTMLButtonElement>('[data-ai]')!.addEventListener('click', async (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const value = aiBrief();
  if (navigator.clipboard) await navigator.clipboard.writeText(value);
  else {
    const fallback = document.createElement('textarea');
    fallback.value = value;
    fallback.style.position = 'fixed';
    fallback.style.opacity = '0';
    document.body.appendChild(fallback);
    fallback.select();
    document.execCommand('copy');
    fallback.remove();
  }
  button.textContent = 'COPIED — PASTE INTO YOUR AI';
  window.setTimeout(() => { button.textContent = 'COPY AI HANDOFF'; }, 1800);
});
