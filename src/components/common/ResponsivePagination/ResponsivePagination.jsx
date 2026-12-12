import { Pagination, useMediaQuery, useTheme } from '@mui/material';

/**
 * Responsive wrapper around MUI Pagination.
 * Condenses page numbers and enables wrapping on mobile (< 600px) so buttons
 * never overflow horizontally, while preserving desktop spacing and props.
 */
const ResponsivePagination = ({
  size,
  siblingCount,
  boundaryCount,
  sx,
  ...props
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const responsiveSx = {
    width: '100%',
    maxWidth: '100%',
    display: 'flex',
    justifyContent: 'center',
    '& .MuiPagination-ul': {
      flexWrap: 'wrap',
      justifyContent: 'center',
      maxWidth: '100%',
      rowGap: { xs: 0.75, sm: 0 },
    },
    ...(isMobile
      ? {
          '& .MuiPaginationItem-root': {
            minWidth: 28,
            height: 28,
            fontSize: '0.75rem',
            margin: '0 2px',
            padding: '0 4px',
          },
        }
      : {}),
  };

  const mergedSx = sx
    ? [responsiveSx, ...(Array.isArray(sx) ? sx : [sx])]
    : responsiveSx;

  return (
    <Pagination
      size={isMobile ? 'small' : size}
      siblingCount={isMobile ? 0 : siblingCount}
      boundaryCount={isMobile ? 1 : boundaryCount}
      sx={mergedSx}
      {...props}
    />
  );
};

export default ResponsivePagination;
