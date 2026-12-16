/** Centre codes used by the NASA image library. */
const CENTERS: Record<string, string> = {
  AFRC: "Armstrong Flight Research Center",
  ARC: "Ames Research Center",
  DFRC: "Dryden Flight Research Center",
  GRC: "Glenn Research Center",
  GSFC: "Goddard Space Flight Center",
  HQ: "Siedziba NASA w Waszyngtonie",
  JPL: "Jet Propulsion Laboratory",
  JSC: "Johnson Space Center",
  KSC: "Kennedy Space Center",
  LARC: "Langley Research Center",
  LRC: "Langley Research Center",
  MSFC: "Marshall Space Flight Center",
  SSC: "Stennis Space Center",
  STSCI: "Space Telescope Science Institute",
  WFF: "Wallops Flight Facility",
};

/** Full name of a centre, or null for a code we do not know. */
export function centerName(code: string | null | undefined): string | null {
  return CENTERS[code?.trim().toUpperCase() ?? ""] ?? null;
}
