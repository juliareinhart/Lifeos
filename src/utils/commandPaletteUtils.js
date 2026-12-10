function matchesSearch(value, query) {
  return value?.toLowerCase().includes(query)
}

export function buildSearchResults(
  query,
  routines,
  roadmap,
  goals,
  habits,
  notes
) {
  const q = query.toLowerCase()
  const out = []

  function addResults(
    items,
    type,
    matches = (item) => matchesSearch(item.title, q),
    formatTitle = (item) => item.title
  ) {
    items.filter(matches).forEach((item) => {
      out.push({
        type,
        id: item.id,
        title: formatTitle(item),
      })
    })
  }

  addResults(routines, 'routine')

  addResults(
    roadmap,
    'roadmap',
    undefined,
    (item) => `Day ${item.day}: ${item.title}`
  )

  addResults(goals, 'goal')
  addResults(habits, 'habit')

  addResults(
    notes,
    'note',
    (item) =>
      matchesSearch(item.title, q) ||
      matchesSearch(item.content, q),
    (item) => item.title || 'Untitled note'
  )

  return out.slice(0, 30)
}

export async function runCommandPaletteSearch(
  db,
  query,
  isActive,
  setResults
) {
  try {
    const [routines, roadmap, goals, habits, notes] = await Promise.all([
      db.routines.toArray(),
      db.roadmap.toArray(),
      db.goals.toArray(),
      db.habits.toArray(),
      db.notes.toArray(),
    ])

    const results = buildSearchResults(
      query,
      routines,
      roadmap,
      goals,
      habits,
      notes
    )

    if (isActive()) setResults(results)
  } catch (error) {
    if (isActive()) {
      console.error('CommandPalette search failed:', error)
      setResults([])
    }
  }
}