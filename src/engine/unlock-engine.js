/**
 * Configurable unlocking of lessons and boss battles (data/lessons.json).
 * mode 'sequential': a node is unlocked when every ID in its `requires` list is completed.
 * mode 'open': every node is unlocked.
 */

export function isNodeCompleted(id, pairProgress) {
  return Boolean(pairProgress?.lessons?.[id]?.completed || pairProgress?.bosses?.[id]?.passed);
}

export function isUnlocked(node, pairProgress, unlockConfig) {
  if (unlockConfig?.mode === 'open') return true;
  return (node.requires ?? []).every((id) => isNodeCompleted(id, pairProgress));
}

/**
 * Computes the state of every node of the map.
 * @returns {{ worlds: object[], currentId: string|null }}
 */
export function getMapState(lessonsData, pairProgress) {
  const lessonById = new Map(lessonsData.lessons.map((l) => [l.id, l]));
  let currentId = null;
  const nodeState = (node, kind) => {
    const completed = isNodeCompleted(node.id, pairProgress);
    const unlocked = isUnlocked(node, pairProgress, lessonsData.unlock);
    let state = completed ? 'completed' : unlocked ? 'available' : 'locked';
    if (state === 'available' && !currentId) { currentId = node.id; state = 'current'; }
    const record = kind === 'lesson' ? pairProgress?.lessons?.[node.id] : pairProgress?.bosses?.[node.id];
    return { id: node.id, kind, state, stars: record?.stars ?? 0, bestScore: record?.bestScore ?? 0, node };
  };
  const worlds = [...lessonsData.worlds].sort((a, b) => a.order - b.order).map((w) => {
    const lessons = w.lessonIds.map((id) => nodeState(lessonById.get(id), 'lesson'));
    const boss = nodeState(w.boss, 'boss');
    const done = lessons.filter((n) => n.state === 'completed').length;
    return { world: w, lessons, boss, progress: done / lessons.length };
  });
  return { worlds, currentId };
}
