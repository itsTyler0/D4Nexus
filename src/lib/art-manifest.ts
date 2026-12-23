import { z } from "zod";

/** Widest file kept for each variant. Crops are never enlarged. Panoramas may exceed `wide`, up to 3840. */
export const VARIANT_WIDTH: Record<string, number> = { icon: 128, emblem: 96, thumb: 192, card: 720, hero: 1200, wide: 2560, "wide-sm": 1080 };
/** `type:id/variant`, such as `boss:duriel/thumb`. Ids are the ids used in the dataset. */
const use = z.object({ art: z.string().regex(/^(boss|class|mercenary|item|material|scene|season):[a-z0-9-]+\/(icon|emblem|thumb|card|hero|wide)$/), box: z.tuple([z.number().int(), z.number().int(), z.number().int(), z.number().int()]),
  /** Backgrounds: where the subject stands, from 0 (left) to 1 (right). Phones get a crop around it. */
  subject: z.number().min(0).max(1).optional() });
export const artManifestSchema = z.array(
  z.object({
    /** Address on a Blizzard image host, or `file` for an original kept in art-src/. */
    image: z.url().optional(),
    file: z.string().regex(/^art-src\/(press\/)?[\w.-]+$/).optional(),
    /** Id of the Blizzard news article that published it. */
    article: z.string().regex(/^\d+$/).optional(),
    /** Page of an official press kit the file came from. */
    source: z.url().optional(),
    title: z.string(),
    uses: z.array(use).min(1),
  }).refine((s) => !!s.image !== !!s.file, "Give either image or file"),
);
export type ArtManifest = z.infer<typeof artManifestSchema>;
export type ArtIndex = Record<string, Record<string, [file: string, width: number, height: number]>>;
