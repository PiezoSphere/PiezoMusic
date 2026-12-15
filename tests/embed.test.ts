// The embed facade (ADR-011, SPEC §9) shipped with no executing test (REVIEW
// B29). It has one hard promise to keep — nothing is requested from the provider
// before the first tap — and three behaviours that are easy to regress: one
// player per tap, the status copy, and a retry after a failed load.
//
// The module talks to a tiny slice of the DOM, so this file stubs exactly that
// slice (document, an element, an iframe) rather than pulling in a DOM
// environment: the assertions are about the nodes and attributes the module
// creates, not about layout.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const LOADING = 'Loading the player…';
const FAILED = "This player didn't load. Check your connection, then tap Play.";
const ALLOW = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
const URL = 'https://bandcamp.com/EmbeddedPlayer/track=1';
const PROVIDER = 'Bandcamp';
const TITLE = 'A Track';

interface StubElement {
  dataset: Record<string, string>;
  children: unknown[];
  textContent: string;
  hidden: boolean;
  focused: boolean;
  attributes: Map<string, string>;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  addEventListener(type: string, handler: (event: { type: string }) => void): void;
  dispatch(type: string): void;
  focus(): void;
  replaceChildren(...nodes: unknown[]): void;
  closest(selector: string): unknown;
  [key: string]: unknown;
}

interface ClickHandler {
  (event: { target: unknown; preventDefault(): void }): void;
}

const createdTags: string[] = [];
const createdElements: StubElement[] = [];

const documentStub: {
  documentElement: StubElement;
  activeElement: unknown;
  clickHandlers: ClickHandler[];
  addEventListener(type: string, handler: ClickHandler): void;
  createElement(tag: string): StubElement;
} = {
  documentElement: makeElement(),
  activeElement: null,
  clickHandlers: [],
  addEventListener(type, handler) {
    if (type === 'click') documentStub.clickHandlers.push(handler);
  },
  createElement(tag) {
    createdTags.push(tag);
    const element = makeElement();
    createdElements.push(element);
    return element;
  },
};

function makeElement(overrides: Partial<StubElement> = {}): StubElement {
  const listeners = new Map<string, ((event: { type: string }) => void)[]>();
  const element: StubElement = {
    dataset: {},
    children: [],
    textContent: '',
    hidden: false,
    focused: false,
    attributes: new Map(),
    setAttribute(name, value) {
      element.attributes.set(name, value);
    },
    getAttribute(name) {
      return element.attributes.get(name) ?? null;
    },
    addEventListener(type, handler) {
      listeners.set(type, [...(listeners.get(type) ?? []), handler]);
    },
    dispatch(type) {
      for (const handler of listeners.get(type) ?? []) handler({ type });
    },
    focus() {
      element.focused = true;
      documentStub.activeElement = element;
    },
    replaceChildren(...nodes) {
      element.children = nodes;
    },
    closest() {
      return null;
    },
    ...overrides,
  };
  // The CSP/lint rule bans innerHTML. If the module ever built the iframe from a
  // string, the tap below would throw here instead of shipping.
  Object.defineProperty(element, 'innerHTML', {
    get() {
      throw new Error('embed.ts must not read innerHTML');
    },
    set() {
      throw new Error('embed.ts must not set innerHTML');
    },
  });
  return element;
}

let frame: StubElement;
let status: StubElement;
let button: StubElement;

function makeHost(): StubElement {
  return makeElement({
    dataset: { url: URL, providerName: PROVIDER, title: TITLE },
    querySelector(selector: string) {
      if (selector === '[data-embed-frame]') return frame;
      if (selector === '[data-embed-status]') return status;
      return null;
    },
  });
}

/** The play button: a child of the facade host, as the markup arranges it. */
function makeButton(host: StubElement): StubElement {
  return makeElement({
    dataset: {},
    closest(selector: string) {
      if (selector === '[data-embed-play]') return button;
      if (selector === '[data-embed]') return host;
      return null;
    },
  });
}

function tap(): { prevented: boolean; target: StubElement } {
  let prevented = false;
  for (const handler of documentStub.clickHandlers) {
    handler({
      target: button,
      preventDefault: () => {
        prevented = true;
      },
    });
  }
  return { prevented, target: button };
}

const iframe = (): StubElement => frame.children[0] as StubElement;

beforeAll(async () => {
  // The module wires one delegated listener at import time, so the global stub
  // has to exist first. Nothing is imported before this point.
  (globalThis as unknown as { document: unknown }).document = documentStub;
  await import('../portal/src/scripts/embed.ts');
});

beforeEach(() => {
  createdTags.length = 0;
  createdElements.length = 0;
  documentStub.activeElement = null;
  frame = makeElement();
  status = makeElement();
  const host = makeHost();
  button = makeButton(host);
});

describe('the embed facade', () => {
  it('mounts nothing before the tap: no iframe, no request', () => {
    expect(frame.children).toEqual([]);
    expect(status.textContent).toBe('');
    expect(createdTags).toEqual([]);
    expect(button.dataset.mounted).toBeUndefined();
  });

  it('one tap mounts one iframe with the provider url, title and permissions', () => {
    const { prevented } = tap();
    expect(prevented).toBe(true);
    expect(createdTags).toEqual(['iframe']);
    expect(frame.children).toHaveLength(1);

    const player = iframe();
    expect(player.src).toBe(URL);
    expect(player.title).toBe(`${TITLE} player on ${PROVIDER}`);
    expect(player.loading).toBe('lazy');
    expect(player.allow).toBe(ALLOW);
    expect(player.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(player.getAttribute('allowfullscreen')).toBe('');
    expect(player.className).toBe('embed-iframe');

    // The button says what is happening and cannot be tapped again.
    expect(status.textContent).toBe(LOADING);
    expect(button.hidden).toBe(true);
    expect(button.dataset.mounted).toBe('true');
  });

  it('a second tap does not mount a second player', () => {
    tap();
    tap();
    expect(createdTags).toEqual(['iframe']);
    expect(frame.children).toHaveLength(1);
    expect(status.textContent).toBe(LOADING);
  });

  it('clears the status on load and moves focus into the player if the reader is still there', () => {
    tap();
    documentStub.activeElement = button;
    iframe().dispatch('load');
    expect(status.textContent).toBe('');
    expect(iframe().focused).toBe(true);
  });

  it('leaves focus alone when the reader has already moved it', () => {
    tap();
    const elsewhere = makeElement();
    documentStub.activeElement = elsewhere;
    iframe().dispatch('load');
    expect(status.textContent).toBe('');
    expect(iframe().focused).toBe(false);
  });

  it('reports a failed load, gives the play button back, and lets the next tap retry', () => {
    tap();
    iframe().dispatch('error');
    expect(status.textContent).toBe(FAILED);
    expect(frame.children).toEqual([]);
    expect(button.hidden).toBe(false);
    expect(button.focused).toBe(true);

    // The guard left by the first tap is cleared, so a retry actually mounts.
    // Before this fix the button was permanently dead after one failure.
    expect(button.dataset.mounted).toBe('false');
    tap();
    expect(createdTags).toEqual(['iframe', 'iframe']);
    expect(frame.children).toHaveLength(1);
    expect(status.textContent).toBe(LOADING);
    expect(button.dataset.mounted).toBe('true');
  });

  it('refuses to mount when the facade is missing a provider or url', () => {
    const host = makeHost();
    host.dataset.providerName = '';
    button = makeButton(host);

    const { prevented } = tap();
    expect(prevented).toBe(true);
    expect(createdTags).toEqual([]);
    expect(frame.children).toEqual([]);
    // The guard must not stick on a facade that never mounted anything.
    expect(button.dataset.mounted).toBe('false');
  });

  it('builds nodes with createElement and never an HTML string', () => {
    tap();
    // `createdTags` is recorded by the stub's createElement; a module that built
    // markup with innerHTML would have thrown in the stub above.
    expect(createdTags).toEqual(['iframe']);
    expect(frame.children[0]).toBe(createdElements[0]);
    const source = readFileSync('portal/src/scripts/embed.ts', 'utf8');
    expect(source).not.toMatch(/\.(inner|outer)HTML|insertAdjacentHTML/);
  });
});
