// Finds a city as it is typed. The list ships with the page, so what is typed is never sent anywhere or saved.
const STATES = 'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC Washington, D.C.,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming';
const ABBR = Object.fromEntries(STATES.split(/,(?! D)/).map(s => [plain(s.slice(3)), s.slice(0, 2).toLowerCase()]));
export function plain(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bst\.? /g, 'saint ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
export function parse(text) {
  return text.split('\n').filter(l => l && l[0] !== '#').map(l => { const [name, region, country, lat, lon] = l.split('\t'), us = country === 'USA'; return { name, where: us ? region : region && region !== name ? `${region}, ${country}` : country, lat: +lat, lon: +lon, us, key: plain(name), tail: [plain(region), plain(country), us ? ABBR[plain(region)] : ''] }; });
}
// Exact names first (biggest first), then US places that start that way, then the rest; the list itself is already biggest first.
export function find(list, typed, max = 5) {
  const comma = typed.indexOf(','), q = plain(typed); if (q.length < 2) return [];
  const words = q.split(' '), tries = []; if (comma < 0) tries.push([q, '']); else tries.push([plain(typed.slice(0, comma)), plain(typed.slice(comma + 1))]);
  if (comma < 0) for (let i = words.length - 1; i > 0; i--) tries.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  for (const [name, rest] of tries) {
    const hit = list.filter(c => c.key.startsWith(name) && (!rest || c.tail.some(t => t && t.startsWith(rest)))); if (!hit.length) continue;
    const state = c => rest && c.tail[2] === rest ? 0 : 1, rank = c => state(c) * 4 + (c.key === name ? 0 : c.us ? 1 : 2);
    return hit.map((c, i) => [rank(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max).map(x => x[2]);
  }
  return [];
}
