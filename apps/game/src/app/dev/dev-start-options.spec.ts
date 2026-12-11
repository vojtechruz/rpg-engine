import type { PartyRules } from '../session/party-rules';
import { defaultParty, devStartOptions } from './dev-start-options';

const rules = (patch: Partial<PartyRules> = {}): PartyRules => ({ min: 1, max: 4, mode: 'custom', locked: [], recommended: ['a', 'b'], custom: true, ...patch });

describe('quick start options', () => {
  it('reads the address', () => {
    expect(devStartOptions('lovecraft', { campaign: 'c', scenario: 's', party: 'a, b,', seed: 'x', do: 'goto cellar; money 5 ;' })).toEqual({
      universe: 'lovecraft',
      campaign: 'c',
      scenario: 's',
      party: ['a', 'b'],
      seed: 'x',
      run: ['goto cellar', 'money 5'],
    });
    expect(devStartOptions(undefined, {})).toEqual({});
  });

  it('takes the recommended party', () => {
    expect(defaultParty(rules(), ['a', 'b', 'c'])).toEqual(['a', 'b']);
  });

  it('keeps the campaign members first and fills up to the smallest party', () => {
    expect(defaultParty(rules({ locked: ['c'], recommended: ['a'], min: 3 }), ['a', 'b', 'c', 'd'])).toEqual(['c', 'a', 'b']);
  });

  it('leaves a fixed party as the campaign wrote it', () => {
    expect(defaultParty(rules({ mode: 'fixed', locked: ['c'], min: 2 }), ['a', 'b', 'c'])).toEqual(['c']);
  });
});
