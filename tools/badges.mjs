// Autocollants vectoriels sur une grille de 32 unités.
export function badges() {
  const motifs = [
    ['Éclat','M16 1L19 12L29 6L22 15L31 19L20 20L21 31L15 22L5 29L10 19L1 15L12 12Z'],
    ['Fleur','M16 9C20 -4 33 8 23 14C37 15 29 31 19 22C20 36 2 30 10 20C-4 23 0 6 12 12C3 3 16 -3 16 9Z'],
    ['Soleil','M16 1L20 7L27 5L25 12L31 16L25 20L27 27L20 25L16 31L12 25L5 27L7 20L1 16L7 12L5 5L12 7Z'],
    ['Éclair','M18 1L4 19H14L11 31L28 12H18Z'],
    ['Cœur','M16 29C-13 9 10 -3 16 9C22 -3 45 9 16 29Z'],
    ['Vague','M2 14Q9 3 16 12T30 10V20Q23 31 16 22T2 24Z'],
    ['Flèche','M2 12H16L14 3L31 16L14 29L16 20H2Z'],
    ['Bulle','M3 4H29V23H19L10 30L11 23H3Z']
  ];
  return motifs.flatMap(([n,d],i)=>[['mandarine','#ff7244'],['lilas','#be9bff'],['citron','#e4fc51']].map(([nom,c],j)=>({
    id:'art-badge-'+i+'-'+j, l:n+' '+nom,
    body:'<g stroke="#221c31" stroke-linejoin="round" stroke-width="1.1"><path d="'+d+'" fill="#221c31" transform="translate(.4 .9)"/><path d="'+d+'" fill="'+c+'"/></g>'
  })));
}
