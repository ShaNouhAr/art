// Caractères Unicode décoratifs : ils restent du texte et se collent partout.
const cp = String.fromCodePoint, plage = (A, a, n, ex = {}) => c => ex[c] || (c >= 'A' && c <= 'Z' ? A && cp(A + c.charCodeAt(0) - 65) : c >= 'a' && c <= 'z' ? a && cp(a + c.charCodeAt(0) - 97) : c >= '0' && c <= '9' ? n && cp(n + +c) : '') || c;
const table = (de, vers) => { const m = new Map([...de].map((c, i) => [c, [...vers][i]])); return c => m.get(c) || c; }, bulle = c => c === '0' ? '⓪' : c >= '1' && c <= '9' ? cp(0x2460 + +c - 1) : '', suit = m => c => /\s/.test(c) ? c : c + m, MAJ = f => c => f(c.toUpperCase());
const RETOURNE = table('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'"()[]<>&_', 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz∀qƆpƎℲפHIſʞ˥WNOԀQɹS┴∩ΛMX⅄Z0ƖᄅƐㄣϛ9ㄥ86˙\'¡¿,„)(][><⅋‾');
export const ECRITURES = [
  ['Gras', plage(0x1d400, 0x1d41a, 0x1d7ce)], ['Gras droit', plage(0x1d5d4, 0x1d5ee, 0x1d7ec)], ['Italique', plage(0x1d608, 0x1d622)], ['Gras penché', plage(0x1d63c, 0x1d656)],
  ['Script', plage(0x1d4d0, 0x1d4ea)], ['Gothique', plage(0x1d56c, 0x1d586)], ['Double trait', plage(0x1d538, 0x1d552, 0x1d7d8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' })], ['Machine', plage(0x1d670, 0x1d68a, 0x1d7f6)],
  ['Bulles', c => bulle(c) || plage(0x24b6, 0x24d0)(c)], ['Bulles noires', MAJ(plage(0x1f150))], ['Carrés', MAJ(plage(0x1f130))], ['Carrés noirs', MAJ(plage(0x1f170))],
  ['Petites capitales', table('abcdefghijklmnopqrstuvwxyz', 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ')], ['Exposant', table('abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVW0123456789+-=()', 'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾')], ['Large', c => c >= '!' && c <= '~' ? cp(c.charCodeAt(0) + 0xfee0) : c],
  ['Barré', suit('\u0336')], ['Souligné', suit('\u0332')], ['Renversé', null],
];
/** Convertit un texte ; les accents sont gardés quand l'écriture le permet. */
export function ecris(txt, f) {
  if (!f) return txt.split('\n').map(l => [...l.normalize('NFD').replace(/\p{M}/gu, '')].reverse().map(RETOURNE).join('')).reverse().join('\n');
  return [...txt.normalize('NFD')].map(c => /\p{M}/u.test(c) ? c : f(c)).join('').normalize('NFC');
}
/** Retire une écriture décorative déjà posée, quand c'est possible. */
export const simple = t => t.replace(/[\u0336\u0332]/g, '').replace(/[\u{1f150}-\u{1f189}]/gu, c => { const n = c.codePointAt(0); return cp(65 + (n >= 0x1f170 ? n - 0x1f170 : n - 0x1f150)); }).normalize('NFKC');
