// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { PublicMarketplacePage } from './PublicMarketplacePage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SAMPLE_API_PRODUCTS = [
  {
    product_id: 'prod_mithila_peacock',
    artisan_id: 'art_sita_devi',
    artisan_name: 'Sita Devi Mahila Samooh',
    region: 'Madhubani, Bihar',
    status: 'READY',
    created_at: '2026-11-01T00:00:00Z',
    image_url: '/images/2adeba65-a3b6-448a-88bb-71068feed09a.jpg',
    images: [{ id: 'img_1', url: '/images/2adeba65-a3b6-448a-88bb-71068feed09a.jpg' }],
    audio: [],
    moq: 1,
    lead_time_days: 14,
    price: { suggested_price: 14500, price_range: [12000, 16000], explanation: 'Fair-trade appraisal.' },
    catalogue: {
      name: 'Madhubani Peacock Scroll',
      craft: 'Mithila Folk Painting',
      category: 'Paintings & Wall Art',
      description: 'Hand-painted peacock and lotus motif.',
      material: 'Handmade paper, natural mineral pigments',
      tags: ['madhubani'],
    },
    pricing: {
      id: 'price_1',
      suggested_price: 14500,
      price_range_low: 12000,
      price_range_high: 16000,
      explanation: 'Fair-trade appraisal.',
    },
    opportunities: [],
  },
  {
    product_id: 'prod_jaipur_vase',
    artisan_id: 'art_neerja',
    artisan_name: 'Neerja Kiln Collective',
    region: 'Jaipur, Rajasthan',
    status: 'READY',
    created_at: '2026-11-02T00:00:00Z',
    image_url: '/images/0a985587-0c5b-4017-b387-ee7e3084f982.jpg',
    images: [{ id: 'img_2', url: '/images/0a985587-0c5b-4017-b387-ee7e3084f982.jpg' }],
    audio: [],
    moq: 1,
    lead_time_days: 10,
    price: { suggested_price: 6200, price_range: [5000, 7500], explanation: 'Quartz glaze craft.' },
    catalogue: {
      name: 'Blue Pottery Floral Vase',
      craft: 'Jaipur Blue Pottery',
      category: 'Ceramics & Vases',
      description: 'Cobalt blue hand-painted pottery vase.',
      material: 'Quartz powder, cobalt glaze',
      tags: ['blue-pottery'],
    },
    pricing: {
      id: 'price_2',
      suggested_price: 6200,
      price_range_low: 5000,
      price_range_high: 7500,
      explanation: 'Quartz glaze craft.',
    },
    opportunities: [],
  },
  {
    product_id: 'prod_pashmina_shawl',
    artisan_id: 'art_kashmir',
    artisan_name: 'Srinagar Loom Guild',
    region: 'Srinagar, Kashmir',
    status: 'READY',
    created_at: '2026-11-03T00:00:00Z',
    image_url: '/images/1de238af-eaa2-4244-8959-4b4deacab81d.jpg',
    images: [{ id: 'img_3', url: '/images/1de238af-eaa2-4244-8959-4b4deacab81d.jpg' }],
    audio: [],
    moq: 5,
    lead_time_days: 30,
    price: { suggested_price: 28500, price_range: [25000, 34000], explanation: 'Changthangi cashmere.' },
    catalogue: {
      name: 'Sozni Pashmina Shawl',
      craft: 'Kashmir Pashmina',
      category: 'Textiles & Shawls',
      description: 'Ultra-fine Changthangi cashmere shawl.',
      material: 'Pure Changthangi Pashmina',
      tags: ['pashmina'],
    },
    pricing: {
      id: 'price_3',
      suggested_price: 28500,
      price_range_low: 25000,
      price_range_high: 34000,
      explanation: 'Changthangi cashmere.',
    },
    opportunities: [],
  },
];

describe('PublicMarketplacePage', () => {
  const mockSuccessResponse = () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ success: true, data: SAMPLE_API_PRODUCTS }),
    json: async () => ({ success: true, data: SAMPLE_API_PRODUCTS }),
  });

  it('renders living heritage hero and API craft catalog with valid numeric pricing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockSuccessResponse()));

    render(
      <PublicMarketplacePage
        onSelectProduct={vi.fn()}
        onEnterStudio={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Living Heritage Meets/i);
    expect(await screen.findByText(/Madhubani Peacock Scroll/i)).toBeInTheDocument();
    expect(screen.getAllByText(/100% GI Tagged/i).length).toBeGreaterThan(0);

    const priceElements = screen.getAllByText(/₹[\d,]+/);
    expect(priceElements.length).toBeGreaterThan(0);
    expect(screen.queryByText(/\[object Object\]/)).not.toBeInTheDocument();
  });

  it('filters catalog items when search input is typed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockSuccessResponse()));

    render(
      <PublicMarketplacePage
        onSelectProduct={vi.fn()}
        onEnterStudio={vi.fn()}
      />
    );

    await screen.findByText(/Sozni Pashmina Shawl/i);
    const searchInput = screen.getByPlaceholderText(/Search by craft, artisan, or state/i);
    fireEvent.change(searchInput, { target: { value: 'Pashmina' } });

    expect(screen.getByText(/Sozni Pashmina Shawl/i)).toBeInTheDocument();
    expect(screen.queryByText(/Blue Pottery Floral Vase/i)).not.toBeInTheDocument();
  });

  it('filters catalog items by category tab selection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockSuccessResponse()));

    render(
      <PublicMarketplacePage
        onSelectProduct={vi.fn()}
        onEnterStudio={vi.fn()}
      />
    );

    await screen.findByText(/Blue Pottery Floral Vase/i);
    const categoryButton = screen.getByRole('button', { name: /Jaipur Blue Pottery/i });
    fireEvent.click(categoryButton);

    expect(screen.getByText(/Blue Pottery Floral Vase/i)).toBeInTheDocument();
    expect(screen.queryByText(/Madhubani Peacock Scroll/i)).not.toBeInTheDocument();
  });
});
