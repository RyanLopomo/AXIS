import type { LocalizedText } from "./softwareScreenshots";

export type SoftwareRelease = {
  version?: string;
  platform?: string;
  fileSize?: string;
  releaseDate?: string;
  downloadUrl?: string;
  sha256?: string;
  requirements?: LocalizedText[];
  installation?: LocalizedText[];
  history?: { version: string; notes: LocalizedText }[];
} & ({ status: "preparing" } | { status: "published"; version: string; platform: string; downloadUrl: string });

// A local development executable is not an approved public installer.
// Publish only after the owner confirms the official artifact and HTTPS URL.
export const astockRelease: SoftwareRelease = { status: "preparing" };

export function officialDownloadUrl(release: SoftwareRelease): string | undefined {
  if (release.status !== "published" || !release.version?.trim() || !release.platform?.trim()) return undefined;
  try {
    const url = new URL(release.downloadUrl);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}
