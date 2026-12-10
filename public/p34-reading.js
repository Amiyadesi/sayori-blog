import { mountDesk } from './p34-desk.js?v=20261210-desk';
export async function mountReadingWorld(isCurrent = () => true) {
  return mountDesk({ site: 'blog', isCurrent });
}
