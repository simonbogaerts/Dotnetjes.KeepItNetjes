// Owner: C — texts for the perk picker and warrant feedback (pure, tested with Vitest).
import { perkById } from '../meta/perks.js';

const ICONS = {
  'coffee-machine': '☕',
  'team-building': '🤝',
  'quarterly-targets': '📈',
  'corner-office': '🏢',
  'open-plan': '🪑',
  overtime: '⏰',
  'pizza-friday': '🍕',
  bonus: '💶',
  'wine-tasting': '🍷',
  standup: '🧍',
};

export function perkCard(id) {
  const perk = perkById(id);
  if (!perk) throw new Error(`unknown perk: ${id}`);
  return { title: perk.name, text: perk.text, icon: ICONS[id] ?? '✨' };
}

export function warrantToastText(amount, total) {
  const what = amount === 1 ? 'warrant' : 'warrants — elite bonus!';
  return `+${amount} 🎫 ${what} (${total} in total)`;
}
