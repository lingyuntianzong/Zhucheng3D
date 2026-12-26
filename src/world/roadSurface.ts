import type { RoadTier } from '../types/world';

// Use the same asphalt surface for road ribbons and moving vehicle contact.
export const ROAD_Y_OFFSET: Record<RoadTier, number> = {
  local: 0.004,
  collector: 0.014,
  secondary: 0.024,
  arterial: 0.034,
};
