export type TabTopic =
  'markers' | 'annotations' | 'multiplayer' | 'customFilters' | 'customCategories';

export type TabChannel = {
  notify(topic?: TabTopic): void;
  subscribe(listener: () => void, topic?: TabTopic): () => void;
  close(): void;
};

type ChannelLike = Pick<BroadcastChannel, 'postMessage' | 'close'> & {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
};

const MESSAGE_KINDS: Readonly<Record<TabTopic, string>> = {
  markers: 'markers-changed',
  annotations: 'annotations-changed',
  multiplayer: 'multiplayer-changed',
  customFilters: 'custom-filters-changed',
  customCategories: 'custom-categories-changed',
};

function defaultFactory(name: string): ChannelLike | null {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
}

function isChange(data: unknown, own: string, topic: TabTopic): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const message = data as { kind?: unknown; from?: unknown };
  return message.kind === MESSAGE_KINDS[topic] && message.from !== own;
}

export function openTabChannel(
  name: string,
  factory: (name: string) => ChannelLike | null = defaultFactory,
): TabChannel | null {
  let channel: ChannelLike | null;
  try {
    channel = factory(name);
  } catch {
    return null;
  }
  if (!channel) return null;
  const open = channel;
  const tabId = crypto.randomUUID();
  let closed = false;

  return {
    notify(topic = 'markers') {
      try {
        open.postMessage({ kind: MESSAGE_KINDS[topic], from: tabId });
      } catch {
        // Canal fermé : les autres onglets rattraperont à leur prochain contrôle.
      }
    },
    subscribe(listener, topic = 'markers') {
      const onMessage = (event: MessageEvent) => {
        if (isChange(event.data, tabId, topic)) listener();
      };
      open.addEventListener('message', onMessage);
      return () => open.removeEventListener('message', onMessage);
    },
    close() {
      if (closed) return;
      closed = true;
      open.close();
    },
  };
}
