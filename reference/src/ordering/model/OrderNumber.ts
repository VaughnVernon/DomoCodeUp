import type { OrderNumberFields } from '../generated/values'

/** The Order Number that a flat Event names. */
export const orderNumberOf = (event: { readonly orderNumber: string }): OrderNumberFields => ({ value: event.orderNumber })
