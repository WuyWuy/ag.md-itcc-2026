import type { CountryConfig } from "./schemas/domain";

/**
 * Round 3 defaults: the Sweden pilot runs only CP1 (CP2 and CP3 move to phase 2), DK only CP1, NO only CP2.
 * Used by the seed (only when a row is missing) and by the API when a country has no row yet.
 */
export const DEFAULT_COUNTRY_CONFIGS: CountryConfig[] = [
  { country: "SE", enabledCheckpoints: ["CP1"], connector: "ERP_SE_FILE", aiEnabled: true },
  { country: "DK", enabledCheckpoints: ["CP1"], connector: "ERP_DK_API", aiEnabled: true },
  { country: "NO", enabledCheckpoints: ["CP2"], connector: "NONE", aiEnabled: false },
];
