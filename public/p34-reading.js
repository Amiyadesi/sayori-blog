import { mountDesk } from './p34-desk.js?v=20261227-amber';
export async function mountReadingWorld(isCurrent = () => true) {
  return mountDesk({ site: 'blog', isCurrent });
}
