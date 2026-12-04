import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../../services/api';
import ProductForm from '../../pages/ProductForm/ProductForm';

const { mockApiGet, mockGetCategories, mockGetCategoryAttributes, mockFetchSettingsOnce } = vi.hoisted(() => ({
  mockApiGet: vi.fn(),
  mockGetCategories: vi.fn(),
  mockGetCategoryAttributes: vi.fn(),
  mockFetchSettingsOnce: vi.fn(),
}));

vi.mock('../../services/seller.service', () => ({
  sellerService: {
    getCategories: mockGetCategories,
    getCategoryAttributes: mockGetCategoryAttributes,
    uploadImage: vi.fn(),
    addImages: vi.fn(),
    removeImage: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
  },
}));

vi.mock('../../utils/settingsCache', () => ({
  fetchSettingsOnce: mockFetchSettingsOnce,
}));

const createTestStore = () =>
  configureStore({
    reducer: {
      auth: (state = { user: { id: 10, role: 'seller', shippingPreference: 'platform' } }) => state,
      ui: (state = {}) => state,
    },
  });

describe('ProductForm Edit Mode Variant Preservation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(api, 'get').mockImplementation(mockApiGet);
    mockFetchSettingsOnce.mockResolvedValue({ commissionSlabs: [], gatewayFee: 2, gst: 18, tcsRate: 1 });
    mockGetCategories.mockResolvedValue({
      data: {
        data: [
          {
            id: 5558,
            name: 'WATER & DRINKING SOLUTIONS',
            slug: 'water-drinking-solutions',
            children: [
              {
                id: 5559,
                name: 'General',
                slug: 'general',
                children: [
                  { id: 5565, name: 'Water Bottles', slug: 'water-bottles', children: [] },
                ],
              },
            ],
          },
        ],
      },
    });

    mockGetCategoryAttributes.mockImplementation(async (catId) => {
      if (Number(catId) === 5558) {
        return {
          data: {
            data: [
              { id: 4421, name: 'Color', input_type: 'text', is_variant: true, options: [] },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });

    mockApiGet.mockImplementation(async (url) => {
      if (url === '/products/88') {
        return {
          data: {
            data: {
              id: 88,
              name: 'Minnie Mouse Water Bottle',
              description: 'Insulated bottle',
              price: '635.00',
              compare_price: '999.00',
              stock_quantity: 15,
              sku: 'BOTTLE-MAIN',
              condition: 'new',
              category_id: 5558,
              subcategory_id: 5559,
              product_type_id: 5565,
              hsn_code: '9617',
              gst_rate: 12,
              images: [{ id: 264, image_url: '/uploads/main.jpeg', color: null, is_primary: true }],
              specifications: [],
              shipping_rules: [],
              variants: [
                {
                  id: 408,
                  sku: 'VAR-BLUE-1',
                  price: '650.00',
                  compare_price: '1050.00',
                  stock_quantity: 5,
                  image_url: '/uploads/blue.jpeg',
                  variant_attributes: { Color: 'Blue' },
                },
                {
                  id: 409,
                  sku: 'VAR-RED-2',
                  price: '700.00',
                  compare_price: '1100.00',
                  stock_quantity: 7,
                  image_url: '/uploads/red.jpeg',
                  variant_attributes: { Color: 'Red' },
                },
                {
                  id: 410,
                  sku: 'VAR-PINK-3',
                  price: '750.00',
                  compare_price: '1200.00',
                  stock_quantity: 9,
                  image_url: '/uploads/pink.jpeg',
                  variant_attributes: { Color: 'pink' },
                },
              ],
            },
          },
        };
      }
      if (url === '/seller/10') {
        return { data: { success: true, data: { id: 10, shippingPreference: 'platform', gstType: 'gstin' } } };
      }
      return { data: { success: true, data: {} } };
    });
  });

  it('preserves loaded variant prices, compare prices, stock, SKUs, and images while category attributes load asynchronously', async () => {
    render(
      <Provider store={createTestStore()}>
        <MemoryRouter initialEntries={['/products/edit/88']}>
          <Routes>
            <Route path="/products/edit/:id" element={<ProductForm />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('VAR-BLUE-1')).toBeInTheDocument();
    });

    // Variant prices (distinct from base product price 635.00)
    expect(screen.getByDisplayValue('650.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('700.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('750.00')).toBeInTheDocument();

    // Variant compare prices
    expect(screen.getByDisplayValue('1050.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1100.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1200.00')).toBeInTheDocument();

    // Variant stock quantities
    expect(screen.getByDisplayValue('5')).toBeInTheDocument();
    expect(screen.getByDisplayValue('7')).toBeInTheDocument();
    expect(screen.getByDisplayValue('9')).toBeInTheDocument();

    // Variant SKUs
    expect(screen.getByDisplayValue('VAR-RED-2')).toBeInTheDocument();
    expect(screen.getByDisplayValue('VAR-PINK-3')).toBeInTheDocument();

    // Variant images rendered in Avatar img tags
    const renderedImgSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src'));
    expect(renderedImgSrcs).toEqual(
      expect.arrayContaining(['/uploads/blue.jpeg', '/uploads/red.jpeg', '/uploads/pink.jpeg'])
    );
  });
});
