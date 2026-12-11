import { describe, it, expect } from 'vitest'
import { buildDailySeries } from './analytics'

const TODAY = '2026-12-11'

describe('buildDailySeries', () => {
  it('returns zero-valued daily results for empty collections', () => {
    expect(
      buildDailySeries([], [], [], [], [], [], 2, TODAY)
    ).toEqual([
      {
        date: '2026-12-10',
        routinePct: 0,
        habitPct: 0,
        score: 0,
        roadmapDoneToday: 0,
      },
      {
        date: '2026-12-11',
        routinePct: 0,
        habitPct: 0,
        score: 0,
        roadmapDoneToday: 0,
      },
    ])
  })

  it('counts multiple completed habit logs on the same date', () => {
    const habits = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const habitLogs = [
      { habitId: 1, date: TODAY, completed: true },
      { habitId: 2, date: TODAY, completed: true },
    ]

    const result = buildDailySeries(
      [], [], habits, habitLogs, [], [], 1, TODAY
    )

    expect(result[0].habitPct).toBe(67)
    expect(result[0].score).toBe(20)
  })

  it('excludes incomplete habit logs', () => {
    const habits = [{ id: 1 }, { id: 2 }]
    const habitLogs = [
      { habitId: 1, date: TODAY, completed: true },
      { habitId: 2, date: TODAY, completed: false },
    ]

    const result = buildDailySeries(
      [], [], habits, habitLogs, [], [], 1, TODAY
    )

    expect(result[0].habitPct).toBe(50)
    expect(result[0].score).toBe(15)
  })

  it('preserves counting of duplicate completed habit records', () => {
    const habits = [{ id: 1 }, { id: 2 }]
    const habitLogs = [
      { habitId: 1, date: TODAY, completed: true },
      { habitId: 1, date: TODAY, completed: true },
    ]

    const result = buildDailySeries(
      [], [], habits, habitLogs, [], [], 1, TODAY
    )

    expect(result[0].habitPct).toBe(100)
    expect(result[0].score).toBe(30)
  })

  it('returns zero habit completion when no habits exist', () => {
    const habitLogs = [
      { habitId: 1, date: TODAY, completed: true },
    ]

    const result = buildDailySeries(
      [], [], [], habitLogs, [], [], 1, TODAY
    )

    expect(result[0].habitPct).toBe(0)
    expect(result[0].score).toBe(0)
  })

  it('counts completed roadmap items using their timestamp date prefix', () => {
    const roadmap = [
      { completed: true, completedAt: `${TODAY}T08:00:00Z` },
      { completed: true, completedAt: `${TODAY}T23:30:00-08:00` },
      { completed: true, completedAt: '2026-12-10T10:00:00Z' },
    ]

    const result = buildDailySeries(
      [], [], [], [], roadmap, [], 1, TODAY
    )

    expect(result[0].roadmapDoneToday).toBe(2)
    expect(result[0].score).toBe(10)
  })

  it('excludes incomplete and undated roadmap items', () => {
    const roadmap = [
      { completed: false, completedAt: `${TODAY}T08:00:00Z` },
      { completed: true },
      { completed: true, completedAt: null },
      { completed: true, completedAt: '' },
      { completed: true, completedAt: `${TODAY}T12:00:00Z` },
    ]

    const result = buildDailySeries(
      [], [], [], [], roadmap, [], 1, TODAY
    )

    expect(result[0].roadmapDoneToday).toBe(1)
    expect(result[0].score).toBe(5)
  })

  it('counts multiple Pomodoro sessions on the matching date', () => {
    const pomodoroSessions = [
      { date: TODAY },
      { date: TODAY },
      { date: '2026-12-10' },
    ]

    const result = buildDailySeries(
      [], [], [], [], [], pomodoroSessions, 1, TODAY
    )

    expect(result[0].score).toBe(5)
  })

  it('preserves complete daily results for mixed historical activity', () => {
    const routines = [{ id: 1 }, { id: 2 }]
    const routineLogs = [
      { routineId: 1, date: '2026-12-09', completed: true },
      { routineId: 1, date: TODAY, completed: true },
      { routineId: 2, date: TODAY, completed: true },
    ]

    const habits = [{ id: 1 }, { id: 2 }]
    const habitLogs = [
      { habitId: 1, date: '2026-12-09', completed: true },
      { habitId: 1, date: TODAY, completed: true },
      { habitId: 2, date: TODAY, completed: true },
    ]

    const roadmap = [
      { completed: true, completedAt: '2026-12-09T08:00:00Z' },
      { completed: true, completedAt: `${TODAY}T09:00:00Z` },
      { completed: true, completedAt: `${TODAY}T10:00:00Z` },
    ]

    const pomodoroSessions = [
      { date: '2026-12-09' },
      { date: '2026-12-09' },
      { date: TODAY },
      { date: TODAY },
      { date: TODAY },
      { date: TODAY },
    ]

    expect(
      buildDailySeries(
        routines,
        routineLogs,
        habits,
        habitLogs,
        roadmap,
        pomodoroSessions,
        3,
        TODAY
      )
    ).toEqual([
      {
        date: '2026-12-09',
        routinePct: 50,
        habitPct: 50,
        score: 45,
        roadmapDoneToday: 1,
      },
      {
        date: '2026-12-10',
        routinePct: 0,
        habitPct: 0,
        score: 0,
        roadmapDoneToday: 0,
      },
      {
        date: '2026-12-11',
        routinePct: 100,
        habitPct: 100,
        score: 90,
        roadmapDoneToday: 2,
      },
    ])
  })

  it('excludes historical records outside the requested date range', () => {
    const habits = [{ id: 1 }]
    const habitLogs = [
      { habitId: 1, date: '2026-12-09', completed: true },
      { habitId: 1, date: '2026-12-12', completed: true },
    ]

    const roadmap = [
      { completed: true, completedAt: '2026-12-09T08:00:00Z' },
      { completed: true, completedAt: '2026-12-12T08:00:00Z' },
    ]

    const pomodoroSessions = [
      { date: '2026-12-09' },
      { date: '2026-12-12' },
    ]

    expect(
      buildDailySeries(
        [], [], habits, habitLogs, roadmap, pomodoroSessions, 2, TODAY
      )
    ).toEqual([
      {
        date: '2026-12-10',
        routinePct: 0,
        habitPct: 0,
        score: 0,
        roadmapDoneToday: 0,
      },
      {
        date: '2026-12-11',
        routinePct: 0,
        habitPct: 0,
        score: 0,
        roadmapDoneToday: 0,
      },
    ])
  })

  it('preserves roadmap and Pomodoro score contribution caps', () => {
    const roadmap = Array.from({ length: 6 }, () => ({
      completed: true,
      completedAt: `${TODAY}T08:00:00Z`,
    }))

    const pomodoroSessions = Array.from({ length: 6 }, () => ({
      date: TODAY,
    }))

    const result = buildDailySeries(
      [], [], [], [], roadmap, pomodoroSessions, 1, TODAY
    )

    expect(result[0].roadmapDoneToday).toBe(6)
    expect(result[0].score).toBe(30)
  })

  it('returns dates in chronological order across month boundaries', () => {
    const result = buildDailySeries(
      [], [], [], [], [], [], 3, '2026-12-01'
    )

    expect(result.map((day) => day.date)).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ])
  })

  it('preserves the default 365-day date range', () => {
    const result = buildDailySeries(
      [], [], [], [], [], [], undefined, TODAY
    )

    expect(result).toHaveLength(365)
    expect(result[0].date).toBe('2025-12-12')
    expect(result[364].date).toBe(TODAY)
  })

  it('returns an empty series when zero days are requested', () => {
    expect(
      buildDailySeries([], [], [], [], [], [], 0, TODAY)
    ).toEqual([])
  })

  it('does not mutate any input collection or record', () => {
    const freezeRecords = (records) =>
      Object.freeze(records.map((record) => Object.freeze(record)))

    const routines = freezeRecords([{ id: 1 }])
    const routineLogs = freezeRecords([
      { routineId: 1, date: TODAY, completed: true },
    ])

    const habits = freezeRecords([{ id: 1 }])
    const habitLogs = freezeRecords([
      { habitId: 1, date: TODAY, completed: true },
    ])

    const roadmap = freezeRecords([
      { completed: true, completedAt: `${TODAY}T08:00:00Z` },
    ])

    const pomodoroSessions = freezeRecords([
      { date: TODAY },
    ])

    expect(
      buildDailySeries(
        routines,
        routineLogs,
        habits,
        habitLogs,
        roadmap,
        pomodoroSessions,
        1,
        TODAY
      )
    ).toEqual([
      {
        date: TODAY,
        routinePct: 100,
        habitPct: 100,
        score: 78,
        roadmapDoneToday: 1,
      },
    ])
  })
})