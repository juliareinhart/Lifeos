export function reorderItems(items, draggedId, targetId) {
  const ordered = [...items]
  const fromIdx = ordered.findIndex((r) => r.id === draggedId)
  const toIdx = ordered.findIndex((r) => r.id === targetId)
  const [moved] = ordered.splice(fromIdx, 1)
  ordered.splice(toIdx, 0, moved)

  return ordered.map((r, i) => ({ ...r, order: i }))
}