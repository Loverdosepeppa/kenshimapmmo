export type TabChannel = {
  notify(): void;
  subscribe(listener: () => void): () => void;
  close(): void;
};

type ChannelLike = Pick<BroadcastChannel, 'postMessage' | 'close'> & {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
};

const MESSAGE_KIND = 'markers-changed';

function defaultFactory(name: string): ChannelLike | null {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
}

function isChange(data: unknown, own: string): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const message = data as { kind?: unknown; from?: unknown };
  return message.kind === MESSAGE_KIND && message.from !== own;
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

  return {
    notify() {
      try {
        open.postMessage({ kind: MESSAGE_KIND, from: tabId });
      } catch {
        // Canal fermé : les autres onglets rattraperont à leur prochain contrôle.
      }
    },
    subscribe(listener) {
      const onMessage = (event: MessageEvent) => {
        if (isChange(event.data, tabId)) listener();
      };
      open.addEventListener('message', onMessage);
      return () => open.removeEventListener('message', onMessage);
    },
    close() {
      open.close();
    },
  };
}
