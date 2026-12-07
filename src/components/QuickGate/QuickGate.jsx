// components/QuickGate.jsx — locks QUICK product pages until the seller turns QUICK ON
import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import BoltIcon from '@mui/icons-material/Bolt';
import api from '../../services/api';

const QuickGate = ({ children }) => {
  const [state, setState] = useState('loading');
  const load = async () => {
    try {
      const res = await api.get('/quick/seller/status');
      setState(res.data?.data?.enabled ? 'on' : 'off');
    } catch (e) { setState((s) => (s === 'loading' ? 'on' : s)); }
  };
  useEffect(() => {
    load();
    window.addEventListener('quick-status-changed', load);
    return () => window.removeEventListener('quick-status-changed', load);
  }, []);
  if (state === 'loading') return null;
  if (state === 'on') return children;
  return (
    <Box sx={{ maxWidth: 480, mx: 'auto', mt: 8, p: 4, textAlign: 'center', borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Box sx={{ width: 56, height: 56, borderRadius: '16px', bgcolor: 'rgba(13,148,136,0.12)', color: '#0D9488', display: 'grid', placeItems: 'center', mx: 'auto', mb: 2 }}>
        <BoltIcon />
      </Box>
      <Typography sx={{ fontSize: 18, fontWeight: 700, mb: 1 }}>QUICK is OFF</Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
        Turn ON "Accept QUICK orders" in the QUICK menu (left side) and set up your shipping. After that all QUICK pages open again (overview, orders, products, inventory, returns and CMS).
      </Typography>
    </Box>
  );
};

export default QuickGate;
