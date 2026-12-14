import { DEFAULT_HOME_CONFIGURATION, normalizeHomeConfiguration } from './homeConfiguration';

describe('normalizeHomeConfiguration', () => {
  it('accepts the default home content', () => {
    expect(normalizeHomeConfiguration(DEFAULT_HOME_CONFIGURATION)).toEqual(DEFAULT_HOME_CONFIGURATION);
  });

  it('rejects duplicate sections and competition IDs', () => {
    const duplicatedSections = {
      ...DEFAULT_HOME_CONFIGURATION,
      sections: DEFAULT_HOME_CONFIGURATION.sections.map((section) => ({ ...section })),
    };
    duplicatedSections.sections[1].key = duplicatedSections.sections[0].key;
    expect(normalizeHomeConfiguration(duplicatedSections)).toBeNull();

    expect(normalizeHomeConfiguration({
      ...DEFAULT_HOME_CONFIGURATION,
      featuredCompetitionIds: ['competition-1', 'competition-1'],
    })).toBeNull();
  });
});
