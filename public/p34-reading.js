import { mountDesk } from './p34-desk.js?v=20261228-letter';
export async function mountReadingWorld(isCurrent = () => true) {
  return mountDesk({ site: 'blog', isCurrent });
}
