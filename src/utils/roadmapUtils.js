
export function filterAndSortRoadmap(
  roadmap,
  categoryFilter,
  statusFilter,
  search,
  sortBy
) {
  let list = roadmap.filter((r) => {
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false
    if (statusFilter === 'completed' && !r.completed) return false
    if (statusFilter === 'incomplete' && r.completed) return false
    if (search) {
      const q = search.toLowerCase()
      const inTitle = r.title?.toLowerCase().includes(q)
      const inCategory = r.category?.toLowerCase().includes(q)
      const inTags = (r.tags || []).some((t) => t.toLowerCase().includes(q))
      if (!inTitle && !inCategory && !inTags) return false
    }
    return true
  })

  list = [...list]
  switch (sortBy) {
    case 'day':
      list.sort((a, b) => (a.day ?? 0) - (b.day ?? 0))
      break
    case 'category':
      list.sort((a, b) => (a.category || '').localeCompare(b.category || '') || (a.day ?? 0) - (b.day ?? 0))
      break
    case 'progress':
      list.sort((a, b) => Number(a.completed) - Number(b.completed) || (a.order ?? 0) - (b.order ?? 0))
      break
    case 'date':
      list.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return (a.day ?? 0) - (b.day ?? 0)
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return a.dueDate.localeCompare(b.dueDate)
      })
      break
    default:
      list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }
  return list
}
