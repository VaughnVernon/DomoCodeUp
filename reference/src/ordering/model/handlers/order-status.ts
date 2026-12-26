
import type { OrderStatus, Stage } from '../values'

/**
 * An Order knows every stage it has reached. That is how it recognizes a report it has already recorded, whatever has
 * happened since (D21).
 */
export const PLACED: OrderStatus = { code: 'Placed', stagesReached: ['Placed'] }

export const hasReached = ({ stagesReached }: OrderStatus, stage: Stage): boolean => stagesReached.includes(stage)

export const reach = ({ stagesReached }: OrderStatus, stage: Stage): OrderStatus => ({ code: stage, stagesReached: [...stagesReached, stage] })
