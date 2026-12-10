// Word filter for public wishes. It only has to catch the worst words; the report button and the
// review page (#/wishreview) catch the rest. Edit the lists here. Matching ignores case, spaces,
// dots, dashes and common letter swaps, so "f.u c k" and "fvck" are caught too.

const EN = [
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore',
  'nigger', 'nigga', 'faggot', 'retard', 'rape', 'porn', 'nude', 'nudes', 'sex', 'kill yourself', 'kys', 'suicide',
];
// Thai: common swear words and slurs. Short words that sit inside normal words (ห่า in ห่าง, หี in หีบ,
// สัตว์ meaning animal) are left out on purpose.
const TH = [
  'เหี้ย', 'สัส', 'ควย', 'เย็ด', 'แตด', 'ระยำ', 'ชาติชั่ว', 'อีดอก', 'อีตอแหล', 'ดอกทอง', 'กะหรี่', 'มึงตาย', 'ไอ้สัตว์', 'อีสัตว์', 'เงี่ยน', 'ส้นตีน', 'พ่อมึง', 'แม่มึง',
];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', v: 'u' };
const squash = (s) => s.toLowerCase().normalize('NFKC')
  .replace(/[013457@$]/g, (c) => LEET[c] || c)
  .replace(/[\s._\-*~'"`!?,]+/g, '');
const EN_SQUASHED = EN.map(squash);
// Words that would match inside harmless words when squashed, so they are only matched as whole words
const WHOLE_ONLY = new Set(['sex', 'dick', 'cock', 'rape', 'nude', 'kys', 'fuk', 'fck']);

export function checkWish(text) {
  const t = String(text || '');
  if (/https?:|www\.|\.(com|net|org|io|me|co|th|ly)\b|@\w/i.test(t)) return 'Wishes cannot have links or handles.';
  if (/\d[\d\s-]{7,}\d/.test(t)) return 'Wishes cannot have phone numbers.';
  const words = t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const squashed = squash(t.replace(/v/gi, 'u'));
  for (let i = 0; i < EN.length; i++) {
    const w = EN[i];
    if (WHOLE_ONLY.has(w) || w.includes(' ')) {
      if (w.includes(' ') ? t.toLowerCase().includes(w) : words.includes(w)) return 'Please keep wishes kind.';
    } else if (squashed.includes(EN_SQUASHED[i])) return 'Please keep wishes kind.';
  }
  const thai = t.replace(/\s+/g, '');
  if (TH.some((w) => thai.includes(w))) return 'Please keep wishes kind.';
  return null;
}
