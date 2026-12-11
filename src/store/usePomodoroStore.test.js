import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../db/db', () => ({
  db: {
    pomodoro: {
      add: vi.fn(),
    },
  },
  getSettings: vi.fn(),
}))

vi.mock('../utils/notifications', () => ({
  showAppNotification: vi.fn(),
  closeAppNotifications: vi.fn(),
}))

import { db, getSettings } from '../db/db'
import {
  showAppNotification,
  closeAppNotifications,
} from '../utils/notifications'

const SETTINGS = {
  pomodoroFocus: 25,
  pomodoroBreak: 5,
  pomodoroLongBreak: 15,
  pomodoroSessionsBeforeLongBreak: 4,
  notificationsEnabled: true,
}

const LIVE_TAG = 'lifeos-pomodoro-live'
const ALERT_TAG = 'lifeos-pomodoro-alert'

let store
let errorSpy

function deferredPromise() {
  let resolve
  let reject

  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

function startExpiringTimer(phase = 'focus', sessionsInCycle = 0) {
  store.setState({
    phase,
    sessionsInCycle,
    running: false,
    endAt: null,
    secondsLeft: 1,
  })

  store.getState().start(SETTINGS)
}

beforeEach(async () => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-11T12:00:00'))

  getSettings.mockResolvedValue(SETTINGS)
  db.pomodoro.add.mockResolvedValue(1)
  showAppNotification.mockResolvedValue({ ok: true })
  closeAppNotifications.mockResolvedValue(undefined)

  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

  const module = await import('./usePomodoroStore')
  store = module.usePomodoroStore
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('automatic Pomodoro phase completion', () => {
  it('records a completed focus session and transitions to a short break', async () => {
    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    expect(getSettings).toHaveBeenCalledTimes(1)
    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)
    expect(db.pomodoro.add).toHaveBeenCalledWith({
      date: '2026-12-11',
      duration: 25,
      createdAt: expect.any(String),
    })

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      endAt: null,
      secondsLeft: 300,
      sessionsInCycle: 1,
    })

    expect(showAppNotification).toHaveBeenCalledWith(
      '✅ Focus session complete!',
      expect.objectContaining({ tag: ALERT_TAG })
    )

    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('transitions to a long break when the session threshold is reached', async () => {
    startExpiringTimer('focus', 3)

    await vi.advanceTimersByTimeAsync(1000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)

    expect(store.getState()).toMatchObject({
      phase: 'longBreak',
      running: false,
      endAt: null,
      secondsLeft: 900,
      sessionsInCycle: 4,
    })
  })

  it.each(['break', 'longBreak'])(
    'returns from %s to focus without recording another session',
    async (phase) => {
      startExpiringTimer(phase, 4)

      await vi.advanceTimersByTimeAsync(1000)

      expect(db.pomodoro.add).not.toHaveBeenCalled()

      expect(store.getState()).toMatchObject({
        phase: 'focus',
        running: false,
        endAt: null,
        secondsLeft: 1500,
        sessionsInCycle: 4,
      })

      expect(showAppNotification).toHaveBeenCalledWith(
        '⚡ Break finished!',
        expect.objectContaining({ tag: ALERT_TAG })
      )
    }
  )

  it('preserves timestamp-based countdown updates before expiration', async () => {
    store.setState({ secondsLeft: 10 })
    store.getState().start(SETTINGS)

    await vi.advanceTimersByTimeAsync(3000)

    expect(store.getState()).toMatchObject({
      running: true,
      secondsLeft: 7,
    })

    expect(getSettings).not.toHaveBeenCalled()
    expect(db.pomodoro.add).not.toHaveBeenCalled()
  })
})

describe('Pomodoro asynchronous failure recovery', () => {
  it('stops the timer when automatic settings retrieval fails', async () => {
    const error = new Error('Settings retrieval failed')
    getSettings.mockRejectedValueOnce(error)

    startExpiringTimer('focus', 2)

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: false,
      endAt: null,
      secondsLeft: 1,
      sessionsInCycle: 2,
    })

    expect(db.pomodoro.add).not.toHaveBeenCalled()
    expect(closeAppNotifications).toHaveBeenCalledWith(LIVE_TAG)

    expect(errorSpy).toHaveBeenCalledWith(
      'Automatic Pomodoro phase completion failed:',
      error
    )

    await vi.advanceTimersByTimeAsync(5000)

    expect(getSettings).toHaveBeenCalledTimes(1)
  })

  it('restores the required recovery state when session persistence fails', async () => {
    const error = new Error('Session persistence failed')
    const customSettings = {
      ...SETTINGS,
      pomodoroFocus: 40,
    }

    getSettings.mockResolvedValue(customSettings)
    db.pomodoro.add.mockRejectedValueOnce(error)

    startExpiringTimer('focus', 2)

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: false,
      endAt: null,
      secondsLeft: 2400,
      sessionsInCycle: 2,
    })

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)

    expect(showAppNotification).not.toHaveBeenCalledWith(
      '✅ Focus session complete!',
      expect.anything()
    )

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro session persistence failed:',
      error
    )

    await vi.advanceTimersByTimeAsync(5000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)
    expect(getSettings).toHaveBeenCalledTimes(1)

    store.getState().start(customSettings)

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: true,
      secondsLeft: 2400,
      sessionsInCycle: 2,
      endAt: Date.now() + 2400 * 1000,
    })
  })

  it('allows a later automatic completion after a persistence failure', async () => {
    db.pomodoro.add.mockRejectedValueOnce(
      new Error('Temporary database failure')
    )

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.getState().running).toBe(false)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(2)

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      endAt: null,
      secondsLeft: 300,
      sessionsInCycle: 1,
    })
  })

  it('allows a later automatic completion after settings retrieval fails', async () => {
    getSettings.mockRejectedValueOnce(
      new Error('Temporary settings failure')
    )

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    expect(store.getState().running).toBe(false)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    expect(getSettings).toHaveBeenCalledTimes(2)
    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      sessionsInCycle: 1,
    })
  })

  it('handles persistence failure during manual skip', async () => {
    const error = new Error('Manual completion failed')
    db.pomodoro.add.mockRejectedValueOnce(error)

    store.setState({ sessionsInCycle: 2 })

    await expect(
      store.getState().skip(SETTINGS)
    ).resolves.toBeUndefined()

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: false,
      endAt: null,
      secondsLeft: 1500,
      sessionsInCycle: 2,
    })

    expect(showAppNotification).not.toHaveBeenCalled()

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro session persistence failed:',
      error
    )
  })
})

describe('automatic Pomodoro completion concurrency', () => {
  it('prevents overlapping attempts while settings retrieval is pending', async () => {
    const pending = deferredPromise()
    getSettings.mockReturnValueOnce(pending.promise)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(5000)

    expect(getSettings).toHaveBeenCalledTimes(1)
    expect(db.pomodoro.add).not.toHaveBeenCalled()

    pending.resolve(SETTINGS)

    await vi.advanceTimersByTimeAsync(0)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      sessionsInCycle: 1,
    })
  })

  it('prevents overlapping attempts while session persistence is pending', async () => {
    const pending = deferredPromise()
    db.pomodoro.add.mockReturnValueOnce(pending.promise)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(5000)

    expect(getSettings).toHaveBeenCalledTimes(1)
    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)
    expect(store.getState().phase).toBe('focus')

    pending.resolve(1)

    await vi.advanceTimersByTimeAsync(0)

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      endAt: null,
      sessionsInCycle: 1,
    })

    await vi.advanceTimersByTimeAsync(5000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)
  })

  it('does not complete a timer reset during pending settings retrieval', async () => {
    const pending = deferredPromise()
    getSettings.mockReturnValueOnce(pending.promise)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    store.getState().reset(SETTINGS)

    pending.resolve(SETTINGS)

    await vi.advanceTimersByTimeAsync(0)

    expect(db.pomodoro.add).not.toHaveBeenCalled()

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: false,
      endAt: null,
      secondsLeft: 1500,
      sessionsInCycle: 0,
    })
  })

  it('does not complete an obsolete timer after a restart', async () => {
    const pending = deferredPromise()
    getSettings.mockReturnValueOnce(pending.promise)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    store.getState().reset(SETTINGS)
    store.getState().start(SETTINGS)

    const restartedEndAt = store.getState().endAt

    pending.resolve(SETTINGS)

    await vi.advanceTimersByTimeAsync(0)

    expect(db.pomodoro.add).not.toHaveBeenCalled()

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: true,
      endAt: restartedEndAt,
      sessionsInCycle: 0,
    })
  })

  it('does not stop a restarted timer when obsolete settings retrieval fails', async () => {
    const pending = deferredPromise()
    getSettings.mockReturnValueOnce(pending.promise)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    store.getState().reset(SETTINGS)
    store.getState().start(SETTINGS)

    const restartedEndAt = store.getState().endAt
    const error = new Error('Obsolete settings request failed')

    pending.reject(error)

    await vi.advanceTimersByTimeAsync(0)

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: true,
      endAt: restartedEndAt,
      sessionsInCycle: 0,
    })

    expect(db.pomodoro.add).not.toHaveBeenCalled()

    expect(errorSpy).toHaveBeenCalledWith(
      'Automatic Pomodoro phase completion failed:',
      error
    )
  })
})

describe('nonblocking Pomodoro notifications', () => {
  it('starts the timer even if the live notification rejects', async () => {
    const error = new Error('Live notification failed')
    showAppNotification.mockRejectedValueOnce(error)

    store.getState().start(SETTINGS)

    await vi.advanceTimersByTimeAsync(0)

    expect(store.getState().running).toBe(true)
    expect(store.getState().endAt).toBe(Date.now() + 1500 * 1000)

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro notification failed:',
      error
    )
  })

  it('pauses the timer even if closing the notification rejects', async () => {
    const error = new Error('Notification closure failed')

    store.getState().start(SETTINGS)
    closeAppNotifications.mockRejectedValueOnce(error)

    store.getState().pause()

    await vi.advanceTimersByTimeAsync(0)

    expect(store.getState()).toMatchObject({
      running: false,
      endAt: null,
      secondsLeft: 1500,
    })

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro notification failed:',
      error
    )
  })

  it('resets the timer even if closing the notification rejects', async () => {
    const error = new Error('Notification closure failed')

    store.getState().start(SETTINGS)
    closeAppNotifications.mockRejectedValueOnce(error)

    store.getState().reset(SETTINGS)

    await vi.advanceTimersByTimeAsync(0)

    expect(store.getState()).toMatchObject({
      running: false,
      endAt: null,
      secondsLeft: 1500,
    })

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro notification failed:',
      error
    )
  })

  it('completes a focus session even if closing the live notification rejects', async () => {
    const error = new Error('Notification closure failed')
    closeAppNotifications.mockRejectedValueOnce(error)

    startExpiringTimer()

    await vi.advanceTimersByTimeAsync(1000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      sessionsInCycle: 1,
    })

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro notification failed:',
      error
    )
  })

  it('preserves successful focus completion if the completion notification rejects', async () => {
    const error = new Error('Completion notification failed')

    startExpiringTimer()

    showAppNotification.mockRejectedValueOnce(error)

    await vi.advanceTimersByTimeAsync(1000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      endAt: null,
      secondsLeft: 300,
      sessionsInCycle: 1,
    })

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro notification failed:',
      error
    )
  })

  it('preserves successful break completion if the completion notification rejects', async () => {
    const error = new Error('Break notification failed')

    startExpiringTimer('break', 2)

    showAppNotification.mockRejectedValueOnce(error)

    await vi.advanceTimersByTimeAsync(1000)

    expect(db.pomodoro.add).not.toHaveBeenCalled()

    expect(store.getState()).toMatchObject({
      phase: 'focus',
      running: false,
      endAt: null,
      secondsLeft: 1500,
      sessionsInCycle: 2,
    })

    expect(errorSpy).toHaveBeenCalledWith(
      'Pomodoro notification failed:',
      error
    )
  })

  it('does not send notifications when notifications are disabled', async () => {
    const settings = {
      ...SETTINGS,
      notificationsEnabled: false,
    }

    getSettings.mockResolvedValue(settings)

    store.setState({ secondsLeft: 1 })
    store.getState().start(settings)

    await vi.advanceTimersByTimeAsync(1000)

    expect(db.pomodoro.add).toHaveBeenCalledTimes(1)
    expect(showAppNotification).not.toHaveBeenCalled()

    expect(store.getState()).toMatchObject({
      phase: 'break',
      running: false,
      sessionsInCycle: 1,
    })
  })
})