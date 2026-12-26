// Yours. CodeUp! created this file once, and never changes it.

import type { ReservationRecorded } from '../events'
import type { Billing } from './ports'

export class CaptureOnReservationHandler {
  static async handle({ orderNumber, backOrderedLines }: ReservationRecorded, billing: Billing): Promise<void> {
    // OPEN: nothing in the models says yet that a back-ordered line is ready to ship, so nothing resumes this.
    if (backOrderedLines.length > 0) return
    await billing.capture({ value: orderNumber })
  }
}
