"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const homeConfiguration_1 = require("./homeConfiguration");
describe('normalizeHomeConfiguration', () => {
    it('accepts the default home content', () => {
        expect((0, homeConfiguration_1.normalizeHomeConfiguration)(homeConfiguration_1.DEFAULT_HOME_CONFIGURATION)).toEqual(homeConfiguration_1.DEFAULT_HOME_CONFIGURATION);
    });
    it('rejects duplicate sections and competition IDs', () => {
        const duplicatedSections = {
            ...homeConfiguration_1.DEFAULT_HOME_CONFIGURATION,
            sections: homeConfiguration_1.DEFAULT_HOME_CONFIGURATION.sections.map((section) => ({ ...section })),
        };
        duplicatedSections.sections[1].key = duplicatedSections.sections[0].key;
        expect((0, homeConfiguration_1.normalizeHomeConfiguration)(duplicatedSections)).toBeNull();
        expect((0, homeConfiguration_1.normalizeHomeConfiguration)({
            ...homeConfiguration_1.DEFAULT_HOME_CONFIGURATION,
            featuredCompetitionIds: ['competition-1', 'competition-1'],
        })).toBeNull();
    });
});
