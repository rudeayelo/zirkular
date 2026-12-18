import type { NewIssue } from '../api'
import type { LogEvent } from './types'

/**
 * Data the client keeps by itself, for a feature the server does not have yet (the mocks).
 * Its events sit under every overlay of the replica; its handler takes the writes that concern it,
 * so they never reach the server.
 */
export type StandingHandler = {
  /** Every event is a write to standing data. */
  claims(events: LogEvent[]): boolean
  /** Keep the claimed events; the caller refreshes the view. */
  accept(events: LogEvent[]): void
  ownsProject(id: string): boolean
  createIssue(input: NewIssue): string
  createEpic(projectId: string, name: string, description: string): string
}

let events: LogEvent[] = []
let handler: StandingHandler | null = null
let onChange: (() => void) | null = null

export const standingEvents = () => events
export const standingHandler = () => handler

export function setStandingHandler(next: StandingHandler | null) {
  handler = next
}

/** `notify: false` leaves the refresh to the caller, who is about to change the view anyway. */
export function setStanding(next: LogEvent[], notify = true) {
  events = next
  if (notify) onChange?.()
}

/** The store registers here, so this module needs no import of it. */
export function onStandingChange(fn: () => void) {
  onChange = fn
}
