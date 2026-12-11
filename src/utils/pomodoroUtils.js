export function calculatePhaseTransition(phase, sessionsInCycle, durations) {
  if (phase === 'focus') {
    const nextCount = sessionsInCycle + 1
    const next = nextCount % durations.beforeLong === 0 ? 'longBreak' : 'break'

    return {
      phase: next,
      secondsLeft: durations[next] * 60,
      sessionsInCycle: nextCount,
    }
  }

  return {
    phase: 'focus',
    secondsLeft: durations.focus * 60,
  }
}