export async function loadContent() {
  const get = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return res.json();
  };
  const week = await get('content/week1.json');
  const extra = await get('content/extra.json').catch(() => ({ wordle: [], nouns: [] }));
  const items = new Map((week.items ?? []).map((i) => [i.id, i]));
  const days = [...(week.days ?? [])].sort((a, b) => a.day - b.day);
  const sentences = [
    ...[...items.values()].filter((i) => i.type === 'sentence'),
    ...days.flatMap((d) => d.scene?.lines ?? []),
  ];
  return { items, days, sidequests: week.sidequests ?? [], extra, sentences };
}
