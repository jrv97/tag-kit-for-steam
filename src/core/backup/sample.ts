import { type BackupContents, encodeBackup, readBackup } from "./format";
import sampleConfig from "./sample-config.json";

/** Names the download after the product, for the person who finds it in their downloads. */
export const SAMPLE_FILE_NAME = "tag-kit-sample-settings.json";

/** The sample settings this build ships: the file's text and what it holds. */
export interface Sample {
  readonly text: string;
  readonly contents: BackupContents;
}

/**
 * The bundled sample, or undefined when this build's file is no backup of this version. The file
 * holds exactly what `encodeBackup` writes (a test pins it), so the text is the file itself.
 */
export function readSample(): Sample | undefined {
  const reading = readBackup(JSON.stringify(sampleConfig));
  if (reading.kind !== "backup" || reading.skipped > 0) {
    return undefined;
  }
  return { text: encodeBackup(reading.contents), contents: reading.contents };
}
