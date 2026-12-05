import { describe, expect, it } from 'vitest';
import { resolveMobileRoute } from './mobileLinks';

describe('resolveMobileRoute', () => {
  it('resolves HTTPS app links only for the configured host', () => {
    expect(resolveMobileRoute('https://shop.example.com/products/item-42', 'shop.example.com'))
      .toEqual({ tab: 'product-detail', productId: 'item-42' });
    expect(resolveMobileRoute('https://attacker.example.com/dashboard', 'shop.example.com')).toBeNull();
    expect(resolveMobileRoute('http://shop.example.com/dashboard', 'shop.example.com')).toBeNull();
  });

  it('resolves the app custom scheme without accepting unknown routes', () => {
    expect(resolveMobileRoute('in.kalasathi.app://products/item-42', ''))
      .toEqual({ tab: 'product-detail', productId: 'item-42' });
    expect(resolveMobileRoute('in.kalasathi.app.staging://products/item-42', ''))
      .toEqual({ tab: 'product-detail', productId: 'item-42' });
    expect(resolveMobileRoute('in.kalasathi.app://unknown/path', '')).toBeNull();
  });
});
