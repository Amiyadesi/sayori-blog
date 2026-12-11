import { mountDesk } from './p34-desk.js?v=20261211-desk2';
export async function mountReadingWorld(isCurrent = () => true) {
  return mountDesk({ site: 'blog', isCurrent });
}
