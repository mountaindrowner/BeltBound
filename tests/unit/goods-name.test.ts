import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { goodsName } from '../../src/domain/trade-dock.ts';

describe('goods names in player text', () => {
  const content = bundledContent();
  it('countable goods take a plural; bulk goods stay as they are', () => {
    expect(goodsName(content, 'resource.comet-specimen')).toBe('comet specimens');
    expect(goodsName(content, 'resource.power-core')).toBe('power cores');
    expect(goodsName(content, 'resource.shield-coil')).toBe('shield coils');
    expect(goodsName(content, 'resource.circuit')).toBe('circuits');
    expect(goodsName(content, 'resource.fuel-cell')).toBe('fuel cells');
    expect(goodsName(content, 'resource.boarding-charge')).toBe('boarding charges');
    expect(goodsName(content, 'resource.volatile-ice')).toBe('volatile ice');
    expect(goodsName(content, 'resource.xenon-gas')).toBe('xenon gas');
    expect(goodsName(content, 'resource.optical-lattice')).toBe('optical lattice');
    expect(goodsName(content, 'resource.ferrite-plates')).toBe('ferrite plates');
    // Nacre (M4-17a): relic fragments are counted; biomass, chitin and bio-gel are bulk.
    expect(goodsName(content, 'resource.relic-fragment')).toBe('relic fragments');
    for (const r of ['biomass', 'chitin', 'bio-gel']) expect(goodsName(content, `resource.${r}`)).toBe(r);
  });
});
