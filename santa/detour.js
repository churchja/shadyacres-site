// The long way round: one or two surprise stops before the city. No presents there, just a quick hello.
import { groundKm } from './flight.js';
const S = (name, lat, lon, say) => ({ name, lat, lon, say });
export const STOPS = [
  S('Paris', 48.86, 2.29, 'Hello, Eiffel Tower!'), S('the pyramids', 29.98, 31.13, 'Look, pyramids!'), S('London', 51.5, -.12, 'Hello, Big Ben!'), S('Rome', 41.89, 12.49, 'Pizza break!'),
  S('Amsterdam', 52.37, 4.9, 'Cookie break!'), S('Iceland', 64.15, -21.94, 'Brr! Hot cocoa break!'), S('Finland', 66.5, 25.73, 'Reindeer snack time!'), S('New York City', 40.69, -74.04, 'Hello, Statue of Liberty!'),
  S('Niagara Falls', 43.08, -79.07, 'Splish, splash!'), S('the Grand Canyon', 36.06, -112.14, 'Wow, that is deep!'), S('Mission Control', 29.55, -95.09, 'Hello, Houston!'), S('Cape Canaveral', 28.39, -80.6, 'Look, a rocket!'),
  S('Hawaii', 21.31, -157.86, 'Aloha! Beach break!'), S('Alaska', 61.22, -149.9, 'Hello, moose!'), S('Rio de Janeiro', -22.91, -43.17, 'Time for a stretch!'), S('Peru', -13.16, -72.54, 'Hello, llamas!'),
  S('the Galapagos Islands', -.74, -90.31, 'Hello, giant tortoises!'), S('Kenya', -1.29, 36.82, 'Hello, giraffes!'), S('South Africa', -33.92, 18.42, 'Hello, penguins!'), S('Madagascar', -18.88, 47.51, 'Hello, lemurs!'),
  S('the Great Wall', 40.43, 116.57, 'What a long wall!'), S('Mount Everest', 27.99, 86.93, 'We made it to the top!'), S('Tokyo', 35.68, 139.69, 'Noodle break!'), S('Australia', -33.86, 151.21, 'Hello, kangaroos!'), S('New Zealand', -36.85, 174.76, 'Hello, sheep!')];
const APART = 1500, LEG = 13000;                                       // km: far enough to be a trip, near enough to watch
export function detour(from, to, seen = [], rand = Math.random, two = rand() < .6) {      // `seen`: names used lately, so the next trip is different; `two`: two stops if they fit
  const pick = (at, last, taken) => { const ok = STOPS.filter(s => !taken.includes(s) && [at, to].every(p => groundKm(p, s) > APART) && groundKm(at, s) < LEG && (!last || groundKm(s, to) < LEG)), fresh = ok.filter(s => !seen.includes(s.name)), from = fresh.length ? fresh : ok; return from[Math.floor(rand() * from.length)]; };
  const a = pick(from, !two, []); if (!a) return [];
  const b = two && pick(a, true, [a]); return b ? [a, b] : [a];
}
