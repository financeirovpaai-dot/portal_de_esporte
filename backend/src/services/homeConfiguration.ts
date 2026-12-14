export const HOME_SECTION_KEYS = ['hero', 'highlights', 'modalities', 'events', 'cta'] as const;

export type HomeSectionKey = typeof HOME_SECTION_KEYS[number];

export interface HomeSection {
  key: HomeSectionKey;
  visible: boolean;
}

export interface HomePageConfiguration {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryLabel: string;
  heroSecondaryLabel: string;
  featuredBadge: string;
  gamesTitle: string;
  modalitiesTitle: string;
  modalitiesSubtitle: string;
  eventsTitle: string;
  eventsButtonLabel: string;
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  featuredCompetitionIds: string[];
  sections: HomeSection[];
}

export const DEFAULT_HOME_CONFIGURATION: HomePageConfiguration = {
  heroEyebrow: 'PORTAL ESPORTIVO',
  heroTitle: 'Cobertura completa do esporte em um só lugar.',
  heroSubtitle: 'Notícias, cronograma, resultados e ranking de competições do fim de semana com foco em eventos, corridas, futsal e modalidades esportivas.',
  heroPrimaryLabel: 'Ranking completo',
  heroSecondaryLabel: 'Maiores vencedores',
  featuredBadge: 'Destaque',
  gamesTitle: 'Jogo do fim de semana',
  modalitiesTitle: 'Modalidades',
  modalitiesSubtitle: 'Cobertura por categoria e torneio',
  eventsTitle: 'Eventos em destaque',
  eventsButtonLabel: 'Ver todos',
  ctaTitle: 'Fique por dentro de todas as competições',
  ctaSubtitle: 'Acompanhe inscrições, cronograma, resultados e rankings em tempo real.',
  ctaPrimaryLabel: 'Ver ranking',
  ctaSecondaryLabel: 'Explorar competições',
  featuredCompetitionIds: [],
  sections: HOME_SECTION_KEYS.map((key) => ({ key, visible: true })),
};

const TEXT_FIELDS: Array<[keyof Omit<HomePageConfiguration, 'featuredCompetitionIds' | 'sections'>, number]> = [
  ['heroEyebrow', 80],
  ['heroTitle', 180],
  ['heroSubtitle', 500],
  ['heroPrimaryLabel', 50],
  ['heroSecondaryLabel', 50],
  ['featuredBadge', 40],
  ['gamesTitle', 80],
  ['modalitiesTitle', 80],
  ['modalitiesSubtitle', 180],
  ['eventsTitle', 80],
  ['eventsButtonLabel', 50],
  ['ctaTitle', 120],
  ['ctaSubtitle', 300],
  ['ctaPrimaryLabel', 50],
  ['ctaSecondaryLabel', 50],
];

export function normalizeHomeConfiguration(value: unknown): HomePageConfiguration | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const texts: Partial<Record<keyof HomePageConfiguration, string>> = {};

  for (const [field, maxLength] of TEXT_FIELDS) {
    const text = input[field];
    if (typeof text !== 'string' || text.length > maxLength) return null;
    texts[field] = text.trim();
  }

  if (!texts.heroTitle || !texts.heroPrimaryLabel || !texts.heroSecondaryLabel ||
    !texts.gamesTitle || !texts.modalitiesTitle || !texts.eventsTitle ||
    !texts.eventsButtonLabel || !texts.ctaTitle || !texts.ctaPrimaryLabel || !texts.ctaSecondaryLabel) {
    return null;
  }

  if (!Array.isArray(input.featuredCompetitionIds) || input.featuredCompetitionIds.length > 20 ||
    input.featuredCompetitionIds.some((id) => typeof id !== 'string' || !id.trim() || id.length > 80) ||
    new Set(input.featuredCompetitionIds).size !== input.featuredCompetitionIds.length) {
    return null;
  }

  if (!Array.isArray(input.sections) || input.sections.length !== HOME_SECTION_KEYS.length) return null;
  const sections: HomeSection[] = [];
  for (const section of input.sections) {
    if (!section || typeof section !== 'object' || Array.isArray(section)) return null;
    const candidate = section as Record<string, unknown>;
    if (!HOME_SECTION_KEYS.includes(candidate.key as HomeSectionKey) || typeof candidate.visible !== 'boolean') return null;
    sections.push({ key: candidate.key as HomeSectionKey, visible: candidate.visible });
  }
  if (new Set(sections.map((section) => section.key)).size !== HOME_SECTION_KEYS.length) return null;

  return {
    ...(texts as Omit<HomePageConfiguration, 'featuredCompetitionIds' | 'sections'>),
    featuredCompetitionIds: input.featuredCompetitionIds as string[],
    sections,
  };
}
