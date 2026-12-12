import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import ResponsivePagination from '../../components/common/ResponsivePagination/ResponsivePagination';

const theme = createTheme();

const mockMatchMedia = (matches) => {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

describe('ResponsivePagination (Seller)', () => {
  afterEach(() => {
    mockMatchMedia(false);
  });

  it('renders full sibling pages on desktop and handles page changes', () => {
    mockMatchMedia(false);
    const handleChange = vi.fn();

    render(
      <ThemeProvider theme={theme}>
        <ResponsivePagination count={15} page={7} onChange={handleChange} color="primary" />
      </ThemeProvider>
    );

    expect(screen.getByRole('button', { name: 'Go to page 6' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'page 7' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to page 8' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 8' }));
    expect(handleChange).toHaveBeenCalledWith(expect.anything(), 8);
  });

  it('condenses sibling pages and wraps ul on mobile viewports', () => {
    mockMatchMedia(true);
    const handleChange = vi.fn();

    const { container } = render(
      <ThemeProvider theme={theme}>
        <ResponsivePagination count={15} page={7} onChange={handleChange} color="primary" />
      </ThemeProvider>
    );

    expect(screen.queryByRole('button', { name: 'Go to page 6' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Go to page 8' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'page 7' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to page 15' })).toBeInTheDocument();

    const ul = container.querySelector('.MuiPagination-ul');
    expect(ul).not.toBeNull();
    expect(window.getComputedStyle(ul).flexWrap).toBe('wrap');

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 15' }));
    expect(handleChange).toHaveBeenCalledWith(expect.anything(), 15);
  });
});
