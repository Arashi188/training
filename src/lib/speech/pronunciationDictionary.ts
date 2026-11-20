/**
 * Base pronunciation dictionary (term -> phonetic respelling) for terms that
 * speech engines commonly mispronounce in this context. Admin-editable overrides
 * from the `pronunciations` table are applied on top at runtime.
 *
 * Keys are matched case-insensitively as whole words/terms.
 */
export const BASE_PRONUNCIATIONS: Record<string, string> = {
  // Hebrew
  Elohim: 'Eh-lo-HEEM',
  Adonai: 'Ah-doh-NIGH',
  Yahweh: 'YAH-weh',
  Torah: 'TOH-rah',
  Shema: 'shuh-MAH',
  Shalom: 'shah-LOHM',
  Messiah: 'meh-SIGH-uh',
  Hallelujah: 'hah-leh-LOO-yah',
  Sinai: 'SIGH-nigh',
  Abraham: 'AY-bruh-ham',
  // Greek
  Logos: 'LOH-goss',
  Christos: 'KRIS-toss',
  Agape: 'ah-GAH-pay',
  Koinonia: 'koy-noh-NEE-ah',
  Ekklesia: 'ek-lay-SEE-ah',
  Pneuma: 'NOO-mah',
  Kyrios: 'KEE-ree-oss',
  // Arabic
  Allah: 'Ah-LAH',
  Quran: "koo-RAHN",
  "Qur'an": "koo-RAHN",
  Islam: 'iss-LAHM',
  Muslim: 'MOOS-lim',
  Salah: 'sah-LAH',
  Zakat: 'zah-KAHT',
  Ramadan: 'RAH-mah-dahn',
  Imam: 'ih-MAHM',
  Sunnah: 'SOO-nah',
  Hadith: 'hah-DEETH',
  // Yoruba / African Traditional Religion context
  Yoruba: 'YOH-roo-bah',
  Ifa: 'ee-FAH',
  Orisha: 'oh-REE-shah',
  Olodumare: 'oh-loh-doo-MAH-ray',
  Ogun: 'oh-GOON',
  Sango: 'shahn-GO',
  Obatala: 'oh-bah-TAH-lah',
  Esu: 'EH-shoo',
  Osun: 'aw-SHOON',
  Ado: 'AH-doh',
  Ekiti: 'EH-kee-tee',
  CCTSRC: 'C C T S R C',
}

export type PronunciationMap = Record<string, string>

export function mergePronunciations(overrides: PronunciationMap | null | undefined): PronunciationMap {
  const merged: PronunciationMap = { ...BASE_PRONUNCIATIONS }
  if (overrides) {
    for (const [k, v] of Object.entries(overrides)) {
      if (k && v) merged[k] = v
    }
  }
  return merged
}
