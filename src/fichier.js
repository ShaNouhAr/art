// Enregistrer et partager des fichiers.
import { h, toast } from './ui.js';
export const propre = n => (n || 'art').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'art';
export const poids = n => n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko';
export function telecharge(blob, name) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
export async function partage(blob, name) { const f = new File([blob], name, { type: blob.type }); if (!navigator.canShare?.({ files: [f] })) return toast('Le partage n’est pas possible ici : enregistre le fichier.'); try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast('Partage refusé par le navigateur : enregistre le fichier.'); } }
/** Inscrit la définition d'impression dans un JPEG (en-tête JFIF). */
export async function densite(blob, dpi) { if (blob.type !== 'image/jpeg' || !dpi) return blob; const b = new Uint8Array(await blob.slice(0, 20).arrayBuffer()); if (b[3] !== 0xe0 || String.fromCharCode(...b.slice(6, 10)) !== 'JFIF') return blob; b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; return new Blob([b, blob.slice(20)], { type: blob.type }); }
