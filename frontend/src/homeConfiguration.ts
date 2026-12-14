export const HOME_SECTIONS = [
  { key: 'hero', label: 'Banner principal' },
  { key: 'highlights', label: 'Destaques e notícias' },
  { key: 'modalities', label: 'Modalidades' },
  { key: 'events', label: 'Eventos em destaque' },
  { key: 'cta', label: 'Chamada final' },
] as const;

export type HomeSectionKey = typeof HOME_SECTIONS[number]['key'];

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
  sections: HOME_SECTIONS.map(({ key }) => ({ key, visible: true })),
};
