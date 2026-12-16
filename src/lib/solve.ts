// O teto dobra no máximo esse tanto de vezes antes de desistir
const MAX_DOUBLINGS = 30;

/**
 * O `x` em que `fn`, crescente, cruza zero, por bisseção. O teto dobra até `fn` ficar
 * positiva, e `low` volta quando `fn` já não é negativa nele. Nulo quando nem o maior
 * teto cruza zero. Serve para as taxas de empate, que não têm fórmula fechada quando o
 * IR depende do prazo de cada resgate.
 */
export function solve(
  fn: (x: number) => number,
  low: number,
  high: number,
  tolerance = 0.0001,
): number | null {
  if (fn(low) >= 0) return low;
  let lo = low;
  let hi = high;
  let doublings = 0;
  while (fn(hi) < 0) {
    if (doublings === MAX_DOUBLINGS) return null;
    lo = hi;
    hi = hi === 0 ? 1 : hi * 2;
    doublings += 1;
  }
  while (hi - lo > tolerance) {
    const middle = (lo + hi) / 2;
    if (fn(middle) < 0) lo = middle;
    else hi = middle;
  }
  return (lo + hi) / 2;
}
