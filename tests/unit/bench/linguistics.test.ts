import { describe, expect, it } from 'vitest';
import {
  expandQuery,
  LINGUISTICS_OFF,
  LINGUISTICS_ON,
  normalize,
  stemText,
} from '../../../bench/src/linguistics.js';

describe('normalize', () => {
  it('strips diacritics when on', () => {
    expect(normalize('emissão de nota', LINGUISTICS_ON)).toContain('emissao');
  });

  it('preserves diacritics when off', () => {
    expect(normalize('emissão de nota', LINGUISTICS_OFF)).toContain('emissão');
  });

  it('lowercases in any configuration', () => {
    expect(normalize('NOTA', LINGUISTICS_OFF)).toBe('nota');
  });
});

describe('stemText', () => {
  it('reduces singular and plural to the same stem', () => {
    expect(stemText('documentos')).toBe(stemText('documento'));
  });

  it('reduces conjugated verb forms to the same stem', () => {
    expect(stemText('cancelamos')).toBe(stemText('cancelar'));
  });

  it('preserves the number of words', () => {
    expect(stemText('emitir notas fiscais').split(' ')).toHaveLength(3);
  });
});

describe('expandQuery', () => {
  it('drops stop words when on', () => {
    const expression = expandQuery('como faço para emitir a nota', LINGUISTICS_ON);

    expect(expression).not.toContain('para');
    expect(expression).toContain('emitir');
  });

  it('adds the synonyms of a term to the query expression (FR-0022)', () => {
    const config = {
      ...LINGUISTICS_ON,
      synonyms: new Map([['nota', ['nfse', 'documento-fiscal']]]),
    };

    const expression = expandQuery('nota', config);

    expect(expression).toContain('nfse');
    expect(expression).toContain('documento-fiscal');
  });

  it('does not expand synonyms when the linguistic layer is off', () => {
    const config = {
      ...LINGUISTICS_OFF,
      synonyms: new Map([['nota', ['nfse']]]),
    };

    expect(expandQuery('nota', config)).not.toContain('nfse');
  });

  it('ignores double quotes in the query, so they never reach the FTS5 expression', () => {
    expect(expandQuery('nota "fiscal"', LINGUISTICS_ON)).toBe(expandQuery('nota fiscal', LINGUISTICS_ON));
  });

  it('returns an empty expression when there are only stop words', () => {
    expect(expandQuery('de a o', LINGUISTICS_ON)).toBe('');
  });
});
