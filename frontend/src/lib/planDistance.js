const km = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });

export function planDistance(max, min) {
  const high = km.format(max);
  const low = km.format(min ?? max);
  return low === high ? high : `${low}–${high}`;
}
