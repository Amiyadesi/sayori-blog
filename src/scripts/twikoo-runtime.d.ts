import type { CommentConfig } from '../types/config';
import type { commentControls } from "../i18n/comment-controls";
export function mountTwikoo(container: HTMLElement | null, options: {
  config: NonNullable<CommentConfig['twikoo']> & { path: string; el: string };
  ownerNick: string;
  ownerAvatar: string;
  reviewOnly: boolean;
  isEnglishSite: boolean;
  labels: ReturnType<typeof commentControls> & { loading: string; unavailable: string };
}): () => void;
