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

  it('groups fashion variants and color images when size attribute uses size-like names such as "sizes"', async () => {
    mockGetCategories.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 4036,
            name: 'FASHION & APPAREL',
            slug: 'fashion-apparel',
            category_type: 'fashion',
            children: [
              {
                id: 4070,
                name: "Men's Fashion",
                slug: 'mens-fashion',
                children: [
                  { id: 4092, name: 'Sandals', slug: 'sandals', children: [] },
                ],
              },
            ],
          },
        ],
      },
    });

    mockGetCategoryAttributes.mockImplementation(async (catId) => {
      if (Number(catId) === 4092) {
        return {
          data: {
            data: [
              { id: 590, name: 'sizes', input_type: 'text', is_variant: true, options: [] },
              { id: 592, name: 'Color', input_type: 'text', is_variant: true, options: [] },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });

    mockApiGet.mockImplementation(async (url) => {
      if (url === '/products/115') {
        return {
          data: {
            data: {
              id: 115,
              name: "Men's Black Double Buckle Slide Sandals",
              description: 'Sandals',
              price: '1000.00',
              compare_price: '1495.00',
              stock_quantity: 0,
              sku: '',
              condition: 'new',
              category_id: 4036,
              subcategory_id: 4070,
              product_type_id: 4092,
              hsn_code: '6404',
              gst_rate: 12,
              images: [
                { id: 355, image_url: '/uploads/products/black-1.jpeg', color: 'Black', is_primary: true },
                { id: 356, image_url: '/uploads/products/black-2.jpeg', color: 'Black', is_primary: false },
              ],
              specifications: [],
              shipping_rules: [],
              variants: [
                {
                  id: 484,
                  sku: 'VAR-1796367682274-783',
                  price: '1000.00',
                  compare_price: '1495.00',
                  stock_quantity: 0,
                  image_url: null,
                  variant_attributes: { Color: 'Black', sizes: 'Uk 7' },
                },
                {
                  id: 485,
                  sku: 'VAR-1796367682274-532',
                  price: '1000.00',
                  compare_price: '1495.00',
                  stock_quantity: 0,
                  image_url: null,
                  variant_attributes: { Color: 'Black', sizes: 'Uk 8' },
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

    render(
      <Provider store={createTestStore()}>
        <MemoryRouter initialEntries={['/products/edit/115']}>
          <Routes>
            <Route path="/products/edit/:id" element={<ProductForm />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('VAR-1796367682274-783')).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue('Black')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Uk 7')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Uk 8')).toBeInTheDocument();
    expect(screen.getByDisplayValue('VAR-1796367682274-532')).toBeInTheDocument();

    const renderedImgSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src'));
    expect(renderedImgSrcs).toEqual(
      expect.arrayContaining(['/uploads/products/black-1.jpeg', '/uploads/products/black-2.jpeg'])
    );
  });

  it('preserves saved variants when category attribute name differs in case/alias (e.g. "Colour" vs "Color")', async () => {
    mockGetCategoryAttributes.mockImplementation(async (catId) => {
      if (Number(catId) === 5565) {
        return {
          data: {
            data: [
              {
                id: 9001,
                name: 'Colour',
                input_type: 'select',
                is_variant: true,
                options: [
                  { id: 1, value: 'Blue' },
                  { id: 2, value: 'Red' },
                  { id: 3, value: 'Pink' },
                ],
              },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });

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

    expect(screen.getByDisplayValue('650.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1050.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('VAR-PINK-3')).toBeInTheDocument();
  });

  it('preserves saved variants on edit even when category attributes have no matching variant attribute', async () => {
    mockGetCategoryAttributes.mockImplementation(async () => ({
      data: {
        data: [
          { id: 9002, name: 'Material', input_type: 'text', is_variant: false, options: [] },
        ],
      },
    }));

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

    expect(screen.getByDisplayValue('650.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1050.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('VAR-RED-2')).toBeInTheDocument();
  });
});
