import { describe, it, expect } from 'vitest'
import { calculatePhaseTransition } from './pomodoroUtils'

const DEFAULT_DURATIONS = {
  focus: 25,
  break: 5,
  longBreak: 15,
  beforeLong: 4,
}

describe('calculatePhaseTransition', () => {
  it('transitions the first completed focus session to a short break', () => {
    expect(
      calculatePhaseTransition('focus', 0, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'break',
      secondsLeft: 300,
      sessionsInCycle: 1,
    })
  })

  it('increments the session count after subsequent focus sessions', () => {
    expect(
      calculatePhaseTransition('focus', 1, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'break',
      secondsLeft: 300,
      sessionsInCycle: 2,
    })
  })

  it('selects a short break immediately before the long-break threshold', () => {
    expect(
      calculatePhaseTransition('focus', 2, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'break',
      secondsLeft: 300,
      sessionsInCycle: 3,
    })
  })

  it('selects a long break when the configured threshold is reached', () => {
    expect(
      calculatePhaseTransition('focus', 3, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 900,
      sessionsInCycle: 4,
    })
  })

  it('selects a short break after the first completed cycle', () => {
    expect(
      calculatePhaseTransition('focus', 4, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'break',
      secondsLeft: 300,
      sessionsInCycle: 5,
    })
  })

  it('selects a long break at subsequent multiples of the threshold', () => {
    expect(
      calculatePhaseTransition('focus', 7, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 900,
      sessionsInCycle: 8,
    })
  })

  it('transitions a completed short break back to focus', () => {
    expect(
      calculatePhaseTransition('break', 1, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'focus',
      secondsLeft: 1500,
    })
  })

  it('transitions a completed long break back to focus', () => {
    expect(
      calculatePhaseTransition('longBreak', 4, DEFAULT_DURATIONS)
    ).toEqual({
      phase: 'focus',
      secondsLeft: 1500,
    })
  })

  it('preserves the existing session count when completing a short break', () => {
    const currentState = {
      phase: 'break',
      secondsLeft: 0,
      sessionsInCycle: 3,
    }

    const transition = calculatePhaseTransition(
      currentState.phase,
      currentState.sessionsInCycle,
      DEFAULT_DURATIONS
    )

    expect(transition).not.toHaveProperty('sessionsInCycle')

    expect({
      ...currentState,
      ...transition,
    }).toEqual({
      phase: 'focus',
      secondsLeft: 1500,
      sessionsInCycle: 3,
    })
  })

  it('preserves the cumulative session count when completing a long break', () => {
    const currentState = {
      phase: 'longBreak',
      secondsLeft: 0,
      sessionsInCycle: 8,
    }

    const transition = calculatePhaseTransition(
      currentState.phase,
      currentState.sessionsInCycle,
      DEFAULT_DURATIONS
    )

    expect(transition).not.toHaveProperty('sessionsInCycle')

    expect({
      ...currentState,
      ...transition,
    }).toEqual({
      phase: 'focus',
      secondsLeft: 1500,
      sessionsInCycle: 8,
    })
  })

  it('uses the configured short-break duration', () => {
    const durations = {
      ...DEFAULT_DURATIONS,
      break: 7,
    }

    expect(
      calculatePhaseTransition('focus', 0, durations)
    ).toEqual({
      phase: 'break',
      secondsLeft: 420,
      sessionsInCycle: 1,
    })
  })

  it('uses the configured long-break duration', () => {
    const durations = {
      ...DEFAULT_DURATIONS,
      longBreak: 20,
    }

    expect(
      calculatePhaseTransition('focus', 3, durations)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 1200,
      sessionsInCycle: 4,
    })
  })

  it('uses the configured focus duration when returning from either break', () => {
    const durations = {
      ...DEFAULT_DURATIONS,
      focus: 45,
    }

    expect(
      calculatePhaseTransition('break', 1, durations)
    ).toEqual({
      phase: 'focus',
      secondsLeft: 2700,
    })

    expect(
      calculatePhaseTransition('longBreak', 4, durations)
    ).toEqual({
      phase: 'focus',
      secondsLeft: 2700,
    })
  })

  it('respects a custom long-break session threshold', () => {
    const durations = {
      ...DEFAULT_DURATIONS,
      beforeLong: 3,
    }

    expect(
      calculatePhaseTransition('focus', 1, durations)
    ).toEqual({
      phase: 'break',
      secondsLeft: 300,
      sessionsInCycle: 2,
    })

    expect(
      calculatePhaseTransition('focus', 2, durations)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 900,
      sessionsInCycle: 3,
    })
  })

  it('selects a long break after every focus session when the threshold is one', () => {
    const durations = {
      ...DEFAULT_DURATIONS,
      beforeLong: 1,
    }

    expect(
      calculatePhaseTransition('focus', 0, durations)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 900,
      sessionsInCycle: 1,
    })

    expect(
      calculatePhaseTransition('focus', 1, durations)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 900,
      sessionsInCycle: 2,
    })
  })

  it('does not mutate the supplied duration configuration', () => {
    const durations = Object.freeze({
      ...DEFAULT_DURATIONS,
    })

    expect(
      calculatePhaseTransition('focus', 3, durations)
    ).toEqual({
      phase: 'longBreak',
      secondsLeft: 900,
      sessionsInCycle: 4,
    })

    expect(durations).toEqual(DEFAULT_DURATIONS)
  })
})