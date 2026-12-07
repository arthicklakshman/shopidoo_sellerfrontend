// pages/Quick/ShippingConfig.jsx — seller: switch between Platform shipping and Self shipping
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Box, Button, Card, Chip, Skeleton, Stack, Switch, Typography } from '@mui/material';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import api from '../../services/api';
import { showToast } from '../../features/ui/uiSlice';
import { getErrorMessage } from '../../utils/getErrorMessage';
import QuickGate from '../../components/QuickGate/QuickGate';

const GREEN = '#0B8457';
const GREEN_SWITCH = {
  '& .MuiSwitch-switchBase.Mui-checked': { color: GREEN },
  '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#0FB9B1' },
};
const GREEN_TEXT_BTN = { textTransform: 'none', fontWeight: 600, color: GREEN, '&:hover': { bgcolor: 'rgba(15, 185, 177, 0.08)' } };

const ModeCard = ({ icon: Icon, title, desc, active, checked, disabled, onToggle, children, note }) => (
  <Card sx={{ p: 2.5, borderRadius: '14px', border: 2, borderColor: active ? '#0FB9B1' : 'divider', boxShadow: 'none', bgcolor: active ? 'rgba(15, 185, 177, 0.05)' : 'background.paper' }}>
    <Stack direction="row" spacing={2} alignItems="flex-start">
      <Box sx={{ width: 44, height: 44, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: 'rgba(15, 185, 177, 0.12)', color: GREEN, flexShrink: 0 }}>
        <Icon />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{title}</Typography>
          {active && <Chip size="small" label="Active" sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: '#E8F7EE', color: '#16A34A' }} />}
        </Stack>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>{desc}</Typography>
        {note && <Typography sx={{ fontSize: 12, color: 'warning.main', mt: 0.75, fontWeight: 600 }}>{note}</Typography>}
        {children}
      </Box>
      <Switch checked={checked} disabled={disabled} onChange={(e) => onToggle(e.target.checked)} sx={GREEN_SWITCH} />
    </Stack>
  </Card>
);

const ShippingConfigInner = () => {
  const dispatch = useDispatch();
  const toast = (message, severity = 'success') => dispatch(showToast({ message, severity }));
  const [status, setStatus] = useState(null);
  const [areas, setAreas] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [st, ar] = await Promise.all([api.get('/quick/seller/status'), api.get('/quick/seller/service-areas')]);
      setStatus(st.data?.data || {});
      setAreas(ar.data?.data || []);
    } catch (e) { toast(getErrorMessage(e), 'error'); }
  };
  useEffect(() => {
    load();
    // the setup box (opened from here or from the QUICK switch) tells us when it saved
    window.addEventListener('quick-status-changed', load);
    return () => window.removeEventListener('quick-status-changed', load);
    // eslint-disable-next-line
  }, []);

  if (!status) return <Skeleton variant="rounded" height={260} />;

  const mode = status.ship_mode === 'self' ? 'self' : 'platform';
  const platformPins = status.platform_pincodes || [];
  // Platform areas: the areas saved with the setup. While Platform is the active mode they are the seller's chosen areas;
  // older setups saved no PIN list, so fall back to the chosen area ids.
  const chosenIds = mode === 'platform' ? (status.default_area_ids || []).map(Number) : [];
  const platformAreas = areas.filter((a) => chosenIds.includes(Number(a.id))
    || (a.pincodes || []).some((p) => platformPins.includes(String(p))));
  const bands = status.radius_bands || [];
  const platformAvailable = status.platform_available !== false;

  const openSetup = (m) => window.dispatchEvent(new CustomEvent('quick-open-shipping-setup', { detail: { mode: m } }));

  const save = async (payload, okMsg) => {
    setBusy(true);
    try {
      const res = await api.patch('/quick/seller/status', { config_only: true, ...payload });
      setStatus(res.data?.data || status);
      window.dispatchEvent(new Event('quick-status-changed'));
      toast(okMsg);
    } catch (e) { toast(getErrorMessage(e), 'error'); } finally { setBusy(false); }
  };

  const togglePlatform = (checked) => {
    if (!checked) { toast('To stop Platform shipping, switch Self shipping ON.', 'info'); return; }
    if (!platformAvailable) { toast('Platform shipping is not available at your shop PIN code yet.', 'info'); return; }
    if (!platformAreas.length) { openSetup('platform'); return; } // nothing saved yet: pick the service areas first
    save({ ship_mode: 'platform', platform_area_ids: platformAreas.map((a) => a.id) }, 'Platform shipping is now ON. Shopidoo delivers your QUICK orders.');
  };
  const toggleSelf = (checked) => {
    if (!checked) { toast('To stop Self shipping, switch Platform shipping ON.', 'info'); return; }
    if (!bands.length) { openSetup('self'); return; } // nothing saved yet: set distance and charge first
    save({ ship_mode: 'self', radius_bands: bands, extra_pincodes: status.extra_pincodes || [] }, 'Self shipping is now ON. You deliver your QUICK orders yourself.');
  };

  return (
    <Box sx={{ maxWidth: 760 }}>
      <Typography sx={{ fontSize: 24, fontWeight: 600 }}>Shipping Configuration</Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary', mb: 2.5 }}>
        Choose who delivers your QUICK orders. Only one can be ON at a time. Switching here does not turn QUICK itself ON or OFF, and your other settings are kept.
      </Typography>

      <Stack spacing={2}>
        <ModeCard icon={LocalShippingOutlinedIcon} title="Platform shipping" desc="Shopidoo delivers your orders in the service areas you choose."
          active={mode === 'platform'} checked={mode === 'platform'} disabled={busy} onToggle={togglePlatform}
          note={!platformAvailable ? 'Not available at your shop PIN code yet.' : ''}>
          <Typography sx={{ fontSize: 13, mt: 1.25 }}>
            <b>Service areas:</b> {platformAreas.length ? platformAreas.map((a) => a.name).join(', ') : 'Not chosen yet'}
          </Typography>
          {platformAvailable && (
            <Button size="small" sx={{ ...GREEN_TEXT_BTN, mt: 0.5, ml: -1 }} onClick={() => openSetup('platform')}>
              {platformAreas.length ? 'Change service areas' : 'Choose service areas'}
            </Button>
          )}
        </ModeCard>

        <ModeCard icon={StorefrontOutlinedIcon} title="Self shipping" desc="You deliver yourself. Set how far you deliver and your charge for each distance."
          active={mode === 'self'} checked={mode === 'self'} disabled={busy} onToggle={toggleSelf}>
          <Typography sx={{ fontSize: 13, mt: 1.25 }}>
            <b>Delivery distance:</b>{' '}
            {bands.length ? bands.map((b) => `up to ${b.km} km: ${Number(b.charge) > 0 ? `₹${b.charge}` : 'Free'}`).join('  ·  ') : 'Not set yet'}
          </Typography>
          <Button size="small" sx={{ ...GREEN_TEXT_BTN, mt: 0.5, ml: -1 }} onClick={() => openSetup('self')}>
            {bands.length ? 'Change distance & charge' : 'Set distance & charge'}
          </Button>
        </ModeCard>
      </Stack>
    </Box>
  );
};

const ShippingConfig = () => (
  <QuickGate>
    <ShippingConfigInner />
  </QuickGate>
);

export default ShippingConfig;
