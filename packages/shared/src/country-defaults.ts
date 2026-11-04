import type { CountryConfig } from "./schemas/domain";

/**
 * Roadmap / V1 slide 9 defaults: SE runs all 3 checkpoints, DK only CP1, NO only CP2.
 * Used by the seed (only when a row is missing) and by the API when a country has no row yet.
 */
export const DEFAULT_COUNTRY_CONFIGS: CountryConfig[] = [
  { country: "SE", enabledCheckpoints: ["CP1", "CP2", "CP3"], connector: "ERP_SE_FILE", aiEnabled: true },
  { country: "DK", enabledCheckpoints: ["CP1"], connector: "ERP_DK_API", aiEnabled: true },
  { country: "NO", enabledCheckpoints: ["CP2"], connector: "NONE", aiEnabled: false },
];
