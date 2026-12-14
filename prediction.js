export function predictAge(features) {
  const entries = Object.entries(features).sort(([a], [b]) => a.localeCompare(b));
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  if (!Number.isFinite(total) || total <= 0) {
    throw new Error('样本的总丰度需要是大于 0 的有限数字。');
  }

  let hash = 2166136261;
  for (const [name, value] of entries) {
    const key = `${name}:${Math.round(value / total * 10000)}`;
    for (let index = 0; index < key.length; index++) {
      hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
    }
  }

  return {
    predicted_age: 22 + (hash >>> 0) % 380 / 10,
    model_name: '模拟生成器',
    matched_features: entries.length,
    mode: 'demo',
  };
}
