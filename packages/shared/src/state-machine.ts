import type { OrderStatus } from "./enums";

/**
 * Allowed order status transitions (roadmap: DRAFT → APPROVED → PICKING → PICKED → LOADED).
 * The API rejects anything not listed here with error code INVALID_TRANSITION.
 * Disabled checkpoints are skipped by the API (e.g. DK has only CP1, so APPROVED is final there).
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  DRAFT: ["APPROVED", "REJECTED"],
  APPROVED: ["PICKING", "LOADED"], // LOADED directly only if CP2 is disabled for the country
  REJECTED: [],
  PICKING: ["PICKED"],
  PICKED: ["LOADED"],
  LOADED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}
