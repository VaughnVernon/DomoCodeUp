// Yours. CodeUp! created this file once, and never changes it.

import type { CaptureOnReservationFields } from '../policies'

/** Whether to ask Billing for the payment: only once every line is held (D25). */
export class CaptureOnReservationHandler {
  static handle({ backOrderedLines }: CaptureOnReservationFields): boolean {
    return backOrderedLines.length === 0
  }
}
