import { create } from 'zustand';

const NOTICE_DURATION_MS = 4000;

type NoticeState = { message: string | null };

export const useNoticeStore = create<NoticeState>()(() => ({ message: null }));

let timer: ReturnType<typeof setTimeout> | undefined;

export function clearNotice(): void {
  clearTimeout(timer);
  timer = undefined;
  useNoticeStore.setState({ message: null });
}

export function showNotice(message: string): void {
  clearTimeout(timer);
  useNoticeStore.setState({ message });
  timer = setTimeout(clearNotice, NOTICE_DURATION_MS);
}
