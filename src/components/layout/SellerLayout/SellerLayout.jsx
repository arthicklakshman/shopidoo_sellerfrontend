
import { useEffect, useState, useRef } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import socket from '../../../services/socket';
import SEO from '../../SEO/SEO';
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemButton,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Avatar,
  Divider,
  Tooltip,
  useTheme,
  useMediaQuery,
  Menu,
  MenuItem,
  Badge,
  alpha,
  Collapse,
  Switch,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Checkbox,
  TextField,
  Autocomplete,
} from '@mui/material';

import DashboardIcon from '@mui/icons-material/Dashboard';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import InventoryIcon from '@mui/icons-material/Inventory';
import ReviewsIcon from '@mui/icons-material/Reviews';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import BarChartIcon from '@mui/icons-material/BarChart';
import PersonIcon from '@mui/icons-material/Person';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/Logout';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import StorefrontIcon from '@mui/icons-material/Storefront';
import SupportAgentIcon from '@mui/icons-material/SupportAgent';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import CampaignIcon from '@mui/icons-material/Campaign';
import CircleIcon from '@mui/icons-material/Circle';
import SettingsIcon from '@mui/icons-material/Settings';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn';
import CloseIcon from '@mui/icons-material/Close';
// QUICK / Minutes
import BoltIcon from '@mui/icons-material/Bolt';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarehouseOutlinedIcon from '@mui/icons-material/WarehouseOutlined';
import AssignmentReturnOutlinedIcon from '@mui/icons-material/AssignmentReturnOutlined';
import ViewCarouselOutlinedIcon from '@mui/icons-material/ViewCarouselOutlined';
import api from '../../../services/api';
import QuickMap from '../../QuickGate/QuickMap';
import { toggleTheme, showToast } from '../../../features/ui/uiSlice';
import { logoutSeller, fetchMe } from '../../../features/auth/authSlice';
import Toast from '../../common/Toast/Toast';

const DRAWER_WIDTH = 240;

const NAV_ITEMS = [
  { label: 'Dashboard', icon: DashboardIcon, path: '/dashboard' },
  { label: 'Products', icon: InventoryIcon, path: '/products' },
  { label: 'Reviews', icon: ReviewsIcon, path: '/sellerreviews' },
  { label: 'Orders', icon: ShoppingBagIcon, path: '/orders' },
  { label: 'Returns', icon: AssignmentReturnIcon, path: '/returns' },
  { label: 'Inventory', icon: Inventory2Icon, path: '/inventory' },
  { label: 'Coupons', icon: LocalOfferIcon, path: '/coupons' },
  { label: 'CMS', icon: CampaignIcon, path: '/cms' },
  { label: 'Analytics', icon: BarChartIcon, path: '/analytics' },
  { label: 'Support', icon: SupportAgentIcon, path: '/support' },
  { label: 'Wallet', icon: AccountBalanceWalletIcon, path: '/wallet' },
  { label: 'Profile', icon: PersonIcon, path: '/profile' },
  { label: 'Settings', icon: SettingsIcon, path: '/settings' },
];

// QUICK / Minutes sub-menu
const QUICK_COLOR = '#0D9488';
// Shopidoo green for the QUICK setup dialog (replaces the default purple accents)
const GREEN_TEXT_BTN = { textTransform: 'none', fontWeight: 600, color: '#0B8457', '&:hover': { bgcolor: 'rgba(15, 185, 177, 0.08)' } };
const GREEN_FOCUS = {
  '& label.Mui-focused': { color: '#0B8457' },
  '& .MuiOutlinedInput-root': {
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0B8457' },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#0FB9B1' },
  },
};
const GREEN_MENU_SX = {
  '& .MuiMenuItem-root:hover': { bgcolor: 'rgba(15, 185, 177, 0.12)' },
  '& .MuiMenuItem-root.Mui-selected': { bgcolor: 'rgba(15, 185, 177, 0.18)', color: '#0B8457' },
  '& .MuiMenuItem-root.Mui-selected:hover': { bgcolor: 'rgba(15, 185, 177, 0.24)' },
};
const GREEN_LISTBOX_SX = {
  '& .MuiAutocomplete-option.Mui-focused': { bgcolor: 'rgba(15, 185, 177, 0.12) !important' },
  '& .MuiAutocomplete-option[aria-selected="true"]': { bgcolor: 'rgba(15, 185, 177, 0.18) !important' },
};
const QUICK_NAV_ITEMS = [
  { label: 'QUICK Overview', icon: GridViewOutlinedIcon, path: '/quick' },
  { label: 'QUICK Orders', icon: ShoppingBagOutlinedIcon, path: '/quick/orders' },
  { label: 'QUICK Products', icon: Inventory2OutlinedIcon, path: '/quick/products' },
  { label: 'QUICK Inventory', icon: WarehouseOutlinedIcon, path: '/quick/inventory' },
  { label: 'QUICK Returns', icon: AssignmentReturnOutlinedIcon, path: '/quick/returns' },
  { label: 'Shipping Configuration', icon: LocalShippingOutlinedIcon, path: '/quick/shipping-config' }, // full page: switch between Platform / Self shipping
  { label: 'QUICK CMS', icon: ViewCarouselOutlinedIcon, path: '/quick/cms' },
];

const SellerLayout = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const { user } = useSelector((s) => s.auth);
  const { themeMode } = useSelector((s) => s.ui);
  const isProductFormPage = location.pathname === '/products/new' || /^\/products\/[^/]+\/edit$/.test(location.pathname);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  // QUICK: "Accept QUICK orders" switch (ON when the seller has live QUICK products)
  const [quickStatus, setQuickStatus] = useState({ loaded: false, enabled: false, setupDone: false, total: 0, areaIds: [], charge: '', shopPin: '', bands: [], extraAreaIds: [], extraPincodes: [], shipMode: 'platform', selfPincodes: [], selfCharge: '', platformPincodes: [], platformAvailable: true });
  const [quickSaving, setQuickSaving] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupAreas, setSetupAreas] = useState([]);
  const [setupPick, setSetupPick] = useState([]); // extra PIN codes picked on page 2
  const [pinDir, setPinDir] = useState({}); // { District: [pincodes] }
  const [setupDistrict, setSetupDistrict] = useState('');
  const [setupCharge, setSetupCharge] = useState('');
  const [sellerShipOn, setSellerShipOn] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [shipMode, setShipMode] = useState('platform'); // 'platform' | 'self'
  const [platAreaIds, setPlatAreaIds] = useState([]); // service areas picked for Platform shipping
  const [platPick, setPlatPick] = useState([]); // PIN codes picked for Platform shipping (active service areas only)
  const [setupFromToggle, setSetupFromToggle] = useState(false); // setup box opened by the ON switch (first time): Save also turns QUICK ON
  const [setupStep, setSetupStep] = useState(0); // 0 = by distance (required), 1 = pick areas (optional)
  const [shop, setShop] = useState(null); // registered shop address + map point
  const [pinMoved, setPinMoved] = useState(false); // seller placed the pin by hand
  const [pinReset, setPinReset] = useState(false);
  const [bandRows, setBandRows] = useState([{ km: '', charge: '' }]); // seller types the distances
  const mapQuickStatus = (d = {}) => ({
    loaded: true,
    enabled: !!d.enabled,
    setupDone: !!d.setup_done,
    total: d.total || 0,
    areaIds: d.default_area_ids || [],
    charge: d.default_delivery_charge ?? '',
    shopPin: d.shop_pincode || '',
    bands: d.radius_bands || [],
    extraAreaIds: d.extra_area_ids || [],
    extraPincodes: d.extra_pincodes || [],
    shipMode: d.ship_mode === 'self' ? 'self' : 'platform',
    selfPincodes: d.self_pincodes || [],
    selfCharge: d.self_charge ?? '',
    platformPincodes: d.platform_pincodes || [],
    platformAvailable: d.platform_available !== false,
  });
  const applyQuickStatus = (d = {}) => { const m = mapQuickStatus(d); setQuickStatus(m); return m; };
  const fetchQuickStatus = async () => {
    try {
      const res = await api.get('/quick/seller/status');
      applyQuickStatus(res.data?.data);
    } catch (e) { /* keep last state */ }
  };
  const announceQuick = () => window.dispatchEvent(new Event('quick-status-changed'));
  const saveQuick = async (payload) => {
    setQuickSaving(true);
    setSetupError('');
    try {
      const res = await api.patch('/quick/seller/status', payload);
      applyQuickStatus(res.data?.data);
      setSetupOpen(false);
      announceQuick();
    } catch (e) {
      const msg = e?.response?.data?.message || 'Could not update QUICK. Please try again.';
      if (setupOpen) setSetupError(msg); else dispatch(showToast({ message: msg, severity: 'error' }));
    } finally {
      setQuickSaving(false);
    }
  };
  const openSetup = async (wantMode) => {
    setSetupError('');
    // always start from the latest status (shop address / admin areas may have changed since the page loaded)
    let st = quickStatus;
    try { st = applyQuickStatus((await api.get('/quick/seller/status')).data?.data); } catch (e) { /* use the last known state */ }
    setSetupStep(0);
    setSetupPick(st.extraPincodes || []);
    setShipMode(wantMode === 'self' ? 'self'
      : wantMode === 'platform' && st.platformAvailable !== false ? 'platform'
        : st.platformAvailable === false ? 'self' : (st.shipMode === 'self' ? 'self' : 'platform'));
    setPlatPick(st.platformPincodes || []);
    setPlatAreaIds(st.shipMode === 'platform' ? (st.areaIds || []) : []);
    setSetupDistrict('');
    setBandRows(st.bands.length ? st.bands.map((b) => ({ km: String(b.km), charge: String(b.charge) })) : [{ km: '', charge: '' }]);
    setShop(null);
    setPinMoved(false);
    setPinReset(false);
    setSetupOpen(true);
    const [a, c, sh, dir] = await Promise.allSettled([
      api.get('/quick/seller/service-areas'),
      api.get('/quick/seller/config'),
      api.get('/quick/seller/shop-location'),
      api.get('/quick/seller/pincode-directory'),
    ]);
    if (a.status === 'fulfilled') {
      const list = a.value.data?.data || [];
      setSetupAreas(list);
      // older setups saved whole areas: show their PIN codes as picked so nothing is lost
      if (!(st.extraPincodes || []).length && (st.extraAreaIds || []).length) {
        setSetupPick(list.filter((x) => st.extraAreaIds.includes(x.id)).flatMap((x) => x.pincodes || []));
      }
    }
    if (dir.status === 'fulfilled') setPinDir(dir.value.data?.data || {});
    // show the charge field unless admin has clearly switched seller shipping off
    setSellerShipOn(c.status === 'fulfilled' ? c.value.data?.data?.seller_shipping_enabled !== false && c.value.data?.data?.seller_shipping_enabled !== 0 : true);
    if (sh.status === 'fulfilled') setShop(sh.value.data?.data || { address: '', lat: null, lng: null });
    else {
      setShop({ address: '', lat: null, lng: null });
      setSetupError(sh.reason?.response?.data?.message || 'Could not load your shop address. Please try again.');
    }
  };
  // other QUICK pages (product form > delivery areas > Edit) can ask for the shipping setup
  const openSetupRef = useRef(null);
  openSetupRef.current = openSetup;
  useEffect(() => {
    // detail.mode = 'platform' | 'self': open the setup box on that mode (from the Shipping Configuration page)
    const h = (e) => { setSetupFromToggle(false); openSetupRef.current && openSetupRef.current(e?.detail?.mode); };
    window.addEventListener('quick-open-shipping-setup', h);
    return () => window.removeEventListener('quick-open-shipping-setup', h);
  }, []);
  const handleQuickToggle = (checked) => {
    if (!checked) return saveQuick({ enabled: false });
    // Turning ON opens the setup box (Platform or Self). Turning OFF just hides QUICK.
    // Changing Platform / Self later, without switching QUICK OFF and ON, is done on the Shipping Configuration page.
    setSetupFromToggle(true);
    return openSetup(); // every time the switch is turned ON, the setup box opens first, filled with the saved setup
  };
  const submitSetup = () => {
    if (shipMode === 'platform') {
      return saveQuick({ ...(setupFromToggle ? { enabled: true } : { config_only: true }), ship_mode: 'platform', platform_area_ids: platAreaIds });
    }
    const bands = bandRows.filter((r) => Number(r.km) > 0).map((r) => ({ km: Number(r.km), charge: r.charge === '' ? 0 : Number(r.charge) }));
    const payload = { ...(setupFromToggle ? { enabled: true } : { config_only: true }), ship_mode: 'self', radius_bands: bands, extra_pincodes: setupPick };
    if (pinReset) payload.reset_shop_pin = true;
    else if (pinMoved && shop) { payload.shop_lat = shop.lat; payload.shop_lng = shop.lng; }
    return saveQuick(payload);
  };
  const platformReady = platAreaIds.length > 0; // Platform shipping: pick the service area(s); no PIN codes needed
  const distanceReady = bandRows.some((r) => Number(r.km) > 0) && !!shop && shop.lat != null;

  const [quickOpen, setQuickOpen] = useState(() => location.pathname.startsWith('/quick'));

  useEffect(() => {
    if (location.pathname.startsWith('/quick')) setQuickOpen(true);
  }, [location.pathname]);

  // Load the switch state, and refresh it whenever the seller opens a QUICK page or the QUICK menu
  useEffect(() => {
    fetchQuickStatus();
  }, [location.pathname, quickOpen]);

  const goTo = (path) => {
    if (isMobile) {
      setMobileOpen(false);
      setTimeout(() => navigate(path), 250);
    } else {
      navigate(path);
    }
  };

  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [notifications, setNotifications] = useState([]);
  // Navigating in the same tick as closing the Menu can race with its exit
  // transition/Popper repositioning, leaving a detached menu paper stuck on
  // screen. Deferring the navigate() to the Menu's onExited avoids that.
  const pendingNavigationRef = useRef(null);

  useEffect(() => {
    dispatch(fetchMe());
  }, [dispatch]);

  useEffect(() => {
    fetchNotifications();

    socket.emit('join', `seller_${user?.id}`, {
      id: user?.id,
      name: user?.storeName || user?.businessName || user?.name || 'Seller Store',
    });

    const handleNewNotification = (data) => {
      console.log('SELLER NEW NOTIFICATION', data);
      window.dispatchEvent(new CustomEvent('live-refresh', { detail: data })); // pages reload their data (useLiveRefresh)

      if (
        data.type === 'product_status' ||
        data.type === 'support_reply' ||
        data.type === 'payout_status' ||
        data.type === 'new_order' ||
        data.type === 'quick_new_order' ||
        data.type === 'quick_product' ||
        data.type === 'new_review' ||
        data.type === 'low_stock' ||
        data.type === 'order_delivered' ||
        data.type === 'shipment_status' ||
        data.type === 'order_status_update' ||
        data.type === 'return_penalty'
      ) {
        setNotifications((prev) => {
          const exists = prev.some((n) => n.id === data.id);

          if (exists) return prev;

          return [data, ...prev];
        });
      }
    };

    socket.on('new_notification', handleNewNotification);

    return () => {
      socket.off('new_notification', handleNewNotification);
    };
  }, [user?.id]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);


  useEffect(() => {
    const handleNotificationRead = (e) => {
      const id = e.detail;
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, is_read: true } : n
        )
      );
    };

    window.addEventListener('notification-read', handleNotificationRead);
    return () => {
      window.removeEventListener('notification-read', handleNotificationRead);
    };
  }, []);

  useEffect(() => {
    const closeMenu = () => {
      setNotificationAnchor(null);
    };

    window.addEventListener('close-notification-menu', closeMenu);
    return () => {
      window.removeEventListener('close-notification-menu', closeMenu);
    };
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');

      const onlyProductNotifications = (res.data.data || []).filter(
        (item) =>
          item.type === 'product_status' ||
          item.type === 'support_reply' ||
          item.type === 'payout_status' ||
          item.type === 'new_order' ||
          item.type === 'quick_new_order' ||
          item.type === 'quick_product' ||
          item.type === 'new_review' ||
          item.type === 'low_stock' ||
          item.type === 'order_delivered' ||
          item.type === 'shipment_status' ||
          item.type === 'order_status_update' ||
          item.type === 'return_penalty'
      );

      setNotifications(onlyProductNotifications);
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // QUICK sidebar counters (red badges), same idea as the normal ones
  const QUICK_BADGE_TYPES = { '/quick/orders': 'quick_new_order', '/quick/products': 'quick_product' };
  const quickCount = (path) => notifications.filter((n) => !n.is_read && n.type === QUICK_BADGE_TYPES[path]).length;
  const quickTotal = quickCount('/quick/orders') + quickCount('/quick/products');
  const markQuickRead = async (path) => {
    const type = QUICK_BADGE_TYPES[path];
    if (!type) return;
    const unread = notifications.filter((n) => !n.is_read && n.type === type);
    if (!unread.length) return;
    setNotifications((prev) => prev.map((n) => (n.type === type ? { ...n, is_read: true } : n)));
    try { await Promise.all(unread.map((n) => api.patch(`/notifications/${n.id}/read`))); } catch (e) { console.error(e); }
  };
  const countChip = (count) => count > 0 && (
    <Chip
      label={count > 99 ? '99+' : count}
      size="small"
      sx={{ height: 18, minWidth: 18, fontSize: 11, fontWeight: 700, bgcolor: '#ef4444', color: '#fff', borderRadius: '10px', ml: 1, '& .MuiChip-label': { px: 0.8 } }}
    />
  );

  // Opening the QUICK page you are on clears its counter (also when a new one arrives while you are there)
  useEffect(() => {
    if (QUICK_BADGE_TYPES[location.pathname] && quickCount(location.pathname) > 0) markQuickRead(location.pathname);
  }, [location.pathname, notifications]);

  const handleOpenNotifications = (event) => {
    if (notificationAnchor) {
      setNotificationAnchor(null);
      return;
    }
    setNotificationAnchor(event.currentTarget);
  };

  const handleCloseNotifications = () => {
    setNotificationAnchor(null);
  };

  const handleNotificationClick = async (item) => {
    try {
      if (!item.is_read) {
        await api.patch(`/notifications/${item.id}/read`);
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? {
              ...n,
              is_read: true,
            }
            : n
        )
      );

      if (
        item.type === 'product_status' ||
        item.type === 'product_approval'
      ) {
        navigate(`/products?highlight=${item.reference_id}`);
      }

      if (item.type === 'support_reply') {
        navigate(`/support?highlight=${item.reference_id}`);
      }

      if (item.type === 'payout_status') {
        navigate('/wallet');
      }

      if (
        item.type === 'new_order' ||
        item.type === 'order_delivered' ||
        item.type === 'shipment_status' ||
        item.type === 'order_status_update'
      ) {
        navigate('/orders');
      }

      if (item.type === 'quick_new_order') {
        navigate('/quick/orders');
      }

      if (item.type === 'quick_product') {
        navigate('/quick/products');
      }

      if (item.type === 'new_review') {
        navigate('/sellerreviews');
      }

      if (item.type === 'return_penalty') {
        navigate('/returns');
      }

      handleCloseNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    setAnchorEl(null);
    await dispatch(logoutSeller());
    navigate('/login');
  };

  const renderDrawerContent = () => (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box 
        sx={{
          p: 2.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Box
          onClick={() => navigate('/login')}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', '&:hover': { opacity: 0.85 } }}
        >
          <Avatar
            sx={{
              background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
              width: 36,
              height: 36,
            }}
          >
            <StorefrontIcon fontSize="small" />
          </Avatar>
          <Box>
            <Typography
              variant="subtitle2"
              fontWeight={800}
              sx={{
                background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Shopidoo
            </Typography>

            <Typography variant="caption" color="text.secondary">
              Seller Panel
            </Typography>
          </Box>
        </Box>

        {isMobile && (
          <IconButton
            onClick={() => setMobileOpen(false)}
            size="small"
            sx={{ color: 'text.secondary' }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      <Divider />

      <List sx={{ flex: 1, pt: 1, overflowY: 'auto' }}>
        {NAV_ITEMS.map(({ label, icon: Icon, path }) => {
          const active = location.pathname === path;
          return (
            <ListItem key={path} disablePadding>
              <ListItemButton
                onClick={() => {
                  if (isMobile) {
                    setMobileOpen(false);
                    setTimeout(() => {
                      navigate(path);
                    }, 250);
                  } else {
                    navigate(path);
                  }
                }}
                sx={{
                  mx: 1,
                  borderRadius: 2,
                  mb: 0.5,
                  background: active
                    ? 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)'
                    : 'transparent',
                  color: active ? '#000' : 'text.primary',
                  '&:hover': {
                    background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                    color: '#000',
                  },
                  '& .MuiListItemIcon-root': {
                    color: active ? '#000' : 'text.secondary',
                  },
                  '&:hover .MuiListItemIcon-root': {
                    color: '#000',
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                  <Icon fontSize="small" />
                </ListItemIcon>

                <ListItemText
                  primary={label}
                  primaryTypographyProps={{
                    fontWeight: active ? 700 : 500,
                    fontSize: 14,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}

        {/* ─── QUICK / Minutes ─────────────────────────────────── */}
        <Typography sx={{ px: 2.5, pt: 2, pb: 0.75, fontSize: 11, fontWeight: 700, letterSpacing: 0.8, color: 'text.secondary', textTransform: 'uppercase' }}>
          Local delivery
        </Typography>
        <ListItem disablePadding>
          <ListItemButton
            onClick={() => setQuickOpen((o) => !o)}
            sx={{ mx: 1, borderRadius: 2, mb: 0.5, '&:hover': { bgcolor: alpha(QUICK_COLOR, 0.08) } }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>
              <Box sx={{ width: 26, height: 26, borderRadius: '8px', bgcolor: alpha(QUICK_COLOR, 0.12), color: QUICK_COLOR, display: 'grid', placeItems: 'center' }}>
                <BoltIcon sx={{ fontSize: 17 }} />
              </Box>
            </ListItemIcon>
            <ListItemText primary="QUICK" primaryTypographyProps={{ fontWeight: 700, fontSize: 14 }} />
            <Chip label="LIVE" size="small" sx={{ height: 18, fontSize: 10, fontWeight: 700, bgcolor: '#E8F7EE', color: '#16A34A', mr: 0.5, '& .MuiChip-label': { px: 0.75 } }} />
            {!quickOpen && countChip(quickTotal)}
            {quickOpen ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </ListItemButton>
        </ListItem>
        <Collapse in={quickOpen} timeout="auto" unmountOnExit>
          <List disablePadding sx={{ ml: 3, pl: 1, borderLeft: 1, borderColor: 'divider' }}>
            <ListItem disablePadding sx={{ mb: 0.5 }}>
              <Box sx={{ mx: 0.5, px: 1.25, py: 0.75, width: '100%', borderRadius: 2, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Accept QUICK orders</Typography>
                  <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                    {quickStatus.enabled ? 'ON: your QUICK products are live' : quickStatus.setupDone ? 'OFF: QUICK products hidden' : 'OFF: turn ON to join QUICK'}
                  </Typography>
                  {quickStatus.enabled && (
                    <Typography onClick={() => { setSetupFromToggle(false); openSetup(); }} sx={{ fontSize: 11, color: QUICK_COLOR, fontWeight: 600, cursor: 'pointer' }}>Edit shipping setup</Typography>
                  )}
                </Box>
                <Switch
                  size="small"
                  checked={quickStatus.enabled}
                  disabled={!quickStatus.loaded || quickSaving}
                  onChange={(e) => handleQuickToggle(e.target.checked)}
                />
              </Box>
            </ListItem>
            {QUICK_NAV_ITEMS.map(({ label, icon: Icon, path, action }) => {
              const active = !action && location.pathname === path;
              return (
                <ListItem key={path} disablePadding sx={{ mb: 0.25 }}>
                  <ListItemButton
                    onClick={() => {
                      if (action === 'setup') { if (isMobile) setMobileOpen(false); openSetup(); return; } // Shipping Configuration
                      markQuickRead(path); goTo(path);
                    }}
                    sx={{
                      mx: 0.5,
                      borderRadius: 2,
                      py: 0.75,
                      bgcolor: active ? alpha(QUICK_COLOR, 0.12) : 'transparent',
                      color: active ? QUICK_COLOR : 'text.primary',
                      '&:hover': { bgcolor: alpha(QUICK_COLOR, 0.08) },
                      '& .MuiListItemIcon-root': { color: active ? QUICK_COLOR : 'text.secondary' },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 32 }}>
                      <Icon sx={{ fontSize: 18 }} />
                    </ListItemIcon>
                    <ListItemText primary={label} primaryTypographyProps={{ fontWeight: active ? 700 : 500, fontSize: 13 }} />
                    {countChip(quickCount(path))}
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        </Collapse>
      </List>


      <Divider />

      <Box sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar
            src={user?.avatar}
            sx={{
              width: 36,
              height: 36,
              background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
              color: '#fff',
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {user?.name?.[0]?.toUpperCase()}
          </Avatar>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700} noWrap>
              {user?.name}
            </Typography>

            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              Seller ID: {user?.seller_id || `S${String(user?.id).padStart(5, '0')}`}
            </Typography>

            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {user?.email}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  const renderPinPicker = (pickArr, setPickArr, emptyText, servedOnly = false) => {
                // Full district list. If it has not been imported yet, fall back to Shopidoo's own service-area PIN codes.
                const dirErr = pinDir.__error;
                const cleanDir = Object.fromEntries(Object.entries(pinDir).filter(([k]) => !k.startsWith('__')));
                const hasDir = Object.keys(cleanDir).length > 0;
                // servedOnly (Platform shipping): list only the PIN codes of Shopidoo's active service areas, grouped by area
                const areaDir = Object.fromEntries(setupAreas.filter((x) => x.is_active !== false).map((x) => [x.name, [...(x.pincodes || [])].sort()]));
                const dir = servedOnly ? areaDir : (hasDir ? cleanDir : { 'Shopidoo service areas': [...new Set(setupAreas.flatMap((x) => x.pincodes || []))].sort() });
                const served = new Set(setupAreas.flatMap((x) => x.pincodes || []));
                const districts = Object.keys(dir).sort();
                const pins = dir[setupDistrict] || [];
                const pickedHere = pickArr.filter((x) => pins.includes(x));
                return (
                  <>
                    {dirErr && <Typography sx={{ fontSize: 12, color: 'warning.main', mb: 1 }}>{dirErr}</Typography>}
                    <TextField select fullWidth size="small" label={servedOnly ? 'Service area' : 'District'} value={setupDistrict}
                      onChange={(e) => setSetupDistrict(e.target.value)} sx={{ mb: 1.5, ...GREEN_FOCUS }}
                      SelectProps={{ MenuProps: { slotProps: { paper: { sx: GREEN_MENU_SX } } } }}>
                      {districts.map((d) => <MenuItem key={d} value={d}>{d} ({dir[d].length})</MenuItem>)}
                    </TextField>
                    <Autocomplete multiple disableCloseOnSelect size="small" disabled={!setupDistrict} sx={GREEN_FOCUS} ListboxProps={{ sx: GREEN_LISTBOX_SX }}
                      options={pins} value={pickedHere}
                      onChange={(_, v) => setPickArr((p) => [...new Set([...p.filter((x) => !pins.includes(x)), ...v])])}
                      getOptionLabel={(o) => o}
                      renderOption={(props, o, { selected }) => (
                        <li {...props} key={o}>
                          <Checkbox size="small" checked={selected} sx={{ mr: 1, p: 0.5, '&.Mui-checked': { color: QUICK_COLOR } }} />
                          {o}{!served.has(o) && <Typography component="span" sx={{ ml: 1, fontSize: 11, color: 'text.secondary' }}>(not served by Shopidoo yet)</Typography>}
                        </li>
                      )}
                      renderTags={(v, getTagProps) => v.map((o, i) => <Chip size="small" label={o} {...getTagProps({ index: i })} key={o} />)}
                      renderInput={(params) => <TextField {...params} label={setupDistrict ? `PIN codes in ${setupDistrict}` : (servedOnly ? 'Choose a service area first' : 'Choose a district first')} />}
                    />
                    {setupDistrict && (
                      <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                        <Button size="small" sx={GREEN_TEXT_BTN} onClick={() => setPickArr((p) => [...new Set([...p, ...pins])])}>Select all in {setupDistrict}</Button>
                        <Button size="small" color="inherit" sx={{ textTransform: 'none' }} onClick={() => setPickArr((p) => p.filter((x) => !pins.includes(x)))}>Clear this district</Button>
                      </Box>
                    )}
                    <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 1.5 }}>
                      {pickArr.length ? `${pickArr.length} PIN code${pickArr.length > 1 ? 's' : ''} selected in total.` : emptyText}
                      {pickArr.some((x) => !served.has(x)) && ' PIN codes marked "not served yet" will start working when Shopidoo adds delivery there.'}
                    </Typography>
                  </>
                );
  };

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100%',
        height: { xs: 'auto', md: '100%' },
        width: '100%',
        bgcolor: 'background.default',
      }}
    >
      <SEO title="Seller Dashboard" noIndex={true} />
      <Box
        component="nav"
        sx={{
          width: { md: DRAWER_WIDTH },
          flexShrink: { md: 0 },
        }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          disableScrollLock
          sx={{
            display: { xs: 'block', md: 'none' },
            zIndex: (theme) => theme.zIndex.modal + 10,
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              bgcolor: 'background.paper',
              borderRight: `1px solid ${theme.palette.divider}`,
            },
          }}
        >
          {renderDrawerContent()}
        </Drawer>
        
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              bgcolor: 'background.paper',
              borderRight: `1px solid ${theme.palette.divider}`,
            },
          }}
          open
        >
          {renderDrawerContent()}
        </Drawer>
      </Box>

      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: { xs: 'visible', md: 'hidden' },
          minWidth: 0,
        }}
      >
        <AppBar
          position={isProductFormPage ? 'sticky' : 'static'}
          elevation={0}
          sx={{
            position: { xs: 'sticky', md: isProductFormPage ? 'sticky' : 'static' },
            top: 0,
            zIndex: (theme) => ({
              xs: theme.zIndex.appBar,
              md: theme.zIndex.drawer + 1,
            }),
            bgcolor: 'background.paper',
            color: 'text.primary',
            borderBottom: `1px solid ${theme.palette.divider}`,
          }}
        >
          <Toolbar>
            {isMobile && (
              <IconButton
                onClick={() => setMobileOpen(true)}
                sx={{ mr: 1 }}
              >
                <MenuIcon />
              </IconButton>
            )}

            <Typography variant="h6" fontWeight={700} sx={{ flex: 1 }}>
              {[...NAV_ITEMS, ...QUICK_NAV_ITEMS].find((i) => i.path === location.pathname)?.label ||
                'Seller Panel'}
            </Typography>

            <Tooltip title="Toggle theme">
              <IconButton
                onClick={() => dispatch(toggleTheme())}
                size="small"
              >
                {themeMode === 'dark' ? (
                  <LightModeIcon />
                ) : (
                  <DarkModeIcon />
                )}
              </IconButton>
            </Tooltip>

            <Tooltip title="Notifications">
              <Box
                onClick={handleOpenNotifications}
                sx={{ display: 'flex', alignItems: 'center', height: '100%', cursor: 'pointer', ml: 1 }}
              >
                <IconButton component="span" size="small">
                  <Badge badgeContent={unreadCount} color="error">
                    <NotificationsNoneIcon />
                  </Badge>
                </IconButton>
              </Box>
            </Tooltip>

            <Menu
              anchorEl={notificationAnchor}
              open={Boolean(notificationAnchor)}
              onClose={handleCloseNotifications}
              keepMounted={false}
              disableScrollLock={true}
              marginThreshold={0}
              TransitionProps={{
                onExited: () => {
                  if (pendingNavigationRef.current) {
                    navigate(pendingNavigationRef.current);
                    pendingNavigationRef.current = null;
                  }
                },
              }}
              anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right',
              }}
              transformOrigin={{
                vertical: 'top',
                horizontal: 'right',
              }}
              PaperProps={{
                sx: {
                  width: 360,
                  maxWidth: '95vw',
                  borderRadius: 3,
                  overflow: 'hidden',
                },
              }}
            >
              <Box
                sx={{
                  px: 2,
                  py: 1.5,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: `1px solid ${theme.palette.divider}`,
                }}
              >
                <Box>
                  <Typography fontWeight={700} color="text.primary">Notifications</Typography>

                  <Typography variant="caption" color="text.secondary">
                    {unreadCount} unread
                  </Typography>
                </Box>

                {unreadCount > 0 && (
                  <Typography
                    variant="caption"
                    sx={{
                      background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                    onClick={async () => {
                      try {
                        await Promise.all(
                          notifications
                            .filter((n) => !n.is_read)
                            .map((n) => api.patch(`/notifications/${n.id}/read`))
                        );

                        setNotifications((prev) =>
                          prev.map((n) => ({
                            ...n,
                            is_read: true,
                          }))
                        );
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                  >
                    Mark all as read
                  </Typography>
                )}
              </Box>

              <Box sx={{ maxHeight: 320, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <Box sx={{ p: 3, textAlign: 'center' }}>
                    <Typography color="text.secondary">
                      No notifications
                    </Typography>
                  </Box>
                ) : (
                  notifications.map((item) => (
                    <Box
                      key={item.id}
                      onClick={() => handleNotificationClick(item)}
                      sx={{
                        px: 2,
                        py: 1.5,
                        cursor: 'pointer',
                        borderBottom: `1px solid ${theme.palette.divider}`,
                        bgcolor: item.is_read ? 'background.paper' : alpha(theme.palette.success.main, 0.05),
                        '&:hover': {
                          bgcolor: 'action.hover',
                        },
                      }}
                    >
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        {!item.is_read && (
                          <CircleIcon
                            sx={{
                              fontSize: 10,
                              color: '#0FB9B1',
                              mt: 0.7,
                            }}
                          />
                        )}

                        <Box sx={{ flex: 1 }}>
                          <Typography fontWeight={700} fontSize={14}>
                            {item.title}
                          </Typography>

                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{
                              fontSize: 13,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {item.message}
                          </Typography>

                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: 'block', mt: 0.5 }}
                          >
                            {new Date(item.created_at).toLocaleString()}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  ))
                )}
              </Box>

              <Box
                onClick={() => {
                  pendingNavigationRef.current = '/notifications';
                  handleCloseNotifications();
                }}
                sx={{
                  py: 1.5,
                  textAlign: 'center',
                  background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  fontWeight: 800,
                  cursor: 'pointer',
                  borderTop: `1px solid ${theme.palette.divider}`,
                  '&:hover': {
                    bgcolor: 'action.hover',
                  },
                }}
              >
                View All Notifications
              </Box>
            </Menu>

            <Tooltip title="Account">
              <Box
                onClick={(e) => setAnchorEl(e.currentTarget)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  height: '100%',
                  gap: 1.5,
                  ml: 2,
                  cursor: 'pointer',
                  p: 0.5,
                  borderRadius: 1,
                  '&:hover': {
                    bgcolor: 'action.hover',
                  }
                }}
              >
                <Avatar
                  src={user?.avatar}
                  sx={{
                    width: 36,
                    height: 36,
                    background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  {user?.name?.[0]?.toUpperCase()}
                </Avatar>
                <Box sx={{ display: { xs: 'none', sm: 'block' }, textAlign: 'left' }}>
                  <Typography
                    variant="body2"
                    fontWeight={600}
                    sx={{
                      color: 'text.primary',
                      lineHeight: 1.2,
                    }}
                  >
                    {user?.name}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: 'block',
                      mt: 0.2,
                      fontSize: '11px',
                    }}
                  >
                    Seller ID: {user?.seller_id || `S${String(user?.id).padStart(5, '0')}`}
                  </Typography>
                </Box>
              </Box>
            </Tooltip>

            <Menu
              anchorEl={anchorEl}
              open={!!anchorEl}
              onClose={() => setAnchorEl(null)}
              transformOrigin={{
                horizontal: 'right',
                vertical: 'top',
              }}
              anchorOrigin={{
                horizontal: 'right',
                vertical: 'bottom',
              }}
              disableScrollLock={true}
              marginThreshold={0}
              PaperProps={{
                elevation: 4,
                sx: {
                  minWidth: 200,
                  borderRadius: 2,
                },
              }}
            >
              {/* Profile Dropdown Header matching user screenshot */}
              <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar
                  src={user?.avatar}
                  sx={{
                    width: 36,
                    height: 36,
                    background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  {user?.name?.[0]?.toUpperCase()}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    variant="body2"
                    fontWeight={600}
                    noWrap
                    sx={{
                      color: 'text.primary',
                      fontSize: 14,
                    }}
                  >
                    {user?.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mt: 0.2 }}>
                    Seller ID: {user?.seller_id || `S${String(user?.id).padStart(5, '0')}`}
                  </Typography>
                </Box>
              </Box>

              <Divider sx={{ my: 0.5 }} />

              <MenuItem
                onClick={() => {
                  setAnchorEl(null);
                  navigate('/profile');
                }}
              >
                Profile
              </MenuItem>

              <Divider />

              <MenuItem
                onClick={handleLogout}
                sx={{ color: 'error.main' }}
              >
                <LogoutIcon fontSize="small" sx={{ mr: 1 }} />
                Logout
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: { xs: 'visible', md: 'auto' }, 
            p: { xs: 2, md: 3 },
            pb: { xs: 'calc(80px + env(safe-area-inset-bottom, 0px))', md: 3 },
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            '&::-webkit-scrollbar': { display: 'none' }
          }}
        >
          <Outlet />
        </Box>
      </Box>

      <Dialog open={setupOpen} onClose={() => !quickSaving && setSetupOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Box>
              QUICK shipping setup
              <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 500 }}>
                {shipMode === 'platform' ? 'Platform shipping: pick the service areas you deliver to' : setupStep === 0 ? 'Step 1 of 2: Delivery distance (required)' : 'Step 2 of 2: Pick areas (optional)'}
              </Typography>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          <Typography sx={{ fontSize: 12, fontWeight: 700, mb: 0.75 }}>Who delivers your QUICK orders?</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 2 }}>
            {[
              { v: 'platform', t: 'Platform shipping', d: 'Shopidoo delivers. You pick the service areas.' },
              { v: 'self', t: 'Self shipping', d: 'You deliver yourself. Set your distance and charge on the map.' },
            ].map((o) => (
              <Box key={o.v} role="button" tabIndex={0} aria-disabled={o.v === 'platform' && quickStatus.platformAvailable === false}
                onClick={() => { if (o.v === 'platform' && quickStatus.platformAvailable === false) return; setShipMode(o.v); setSetupStep(0); setSetupError(''); }}
                sx={{ p: 1.25, borderRadius: 2, cursor: o.v === 'platform' && quickStatus.platformAvailable === false ? 'not-allowed' : 'pointer', border: '2px solid', borderColor: shipMode === o.v ? QUICK_COLOR : 'divider', bgcolor: shipMode === o.v ? 'action.hover' : 'transparent',
                  opacity: o.v === 'platform' && quickStatus.platformAvailable === false ? 0.5 : 1 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 700, color: shipMode === o.v ? QUICK_COLOR : 'text.primary' }}>{o.t}</Typography>
                <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                  {o.v === 'platform' && quickStatus.platformAvailable === false ? 'Not available in your area yet. Shopidoo delivery is not running at your shop PIN code.' : o.d}
                </Typography>
              </Box>
            ))}
          </Box>
          {shipMode === 'platform' ? (
            <Box>
              <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 1.5 }}>
                Choose the Shopidoo service areas where you want Shopidoo to deliver your QUICK orders. The PIN codes of each area are already set by admin, so you do not need to pick them. Customers outside the areas you choose cannot order your QUICK products.
              </Typography>
              <TextField select fullWidth size="small" label="Service areas"
                SelectProps={{
                  multiple: true,
                  value: platAreaIds,
                  onChange: (e) => setPlatAreaIds(e.target.value),
                  renderValue: (sel) => setupAreas.filter((x) => sel.includes(x.id)).map((x) => x.name).join(', '),
                  MenuProps: { slotProps: { paper: { sx: GREEN_MENU_SX } } },
                }}
                sx={GREEN_FOCUS}>
                {setupAreas.filter((x) => x.is_active !== false).map((x) => (
                  <MenuItem key={x.id} value={x.id}>
                    <Checkbox size="small" checked={platAreaIds.includes(x.id)} sx={{ mr: 1, p: 0.5, '&.Mui-checked': { color: QUICK_COLOR } }} />
                    {x.name} ({(x.pincodes || []).length} PIN codes)
                  </MenuItem>
                ))}
              </TextField>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 1.5 }}>
                {platAreaIds.length ? `${platAreaIds.length} service area${platAreaIds.length > 1 ? 's' : ''} selected.` : 'No service area selected yet.'}
              </Typography>
            </Box>
          ) : setupStep === 0 ? (
            <Box>
              <Box sx={{ p: 1.25, mb: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Your shop address (from your registration)</Typography>
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{shop ? (shop.address || 'No address found in your profile') : 'Loading...'}</Typography>
                <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>To change it, update your address in Profile. It updates here automatically.</Typography>
              </Box>
              {shop && shop.lat != null ? (
                <Box sx={{ mb: 1.5 }}>
                  <QuickMap lat={shop.lat} lng={shop.lng} radii={bandRows.map((r) => r.km)} color={QUICK_COLOR} />
                  <Typography sx={{ fontSize: 11, color: 'text.secondary', mt: 0.5 }}>The circles on the map show how far you deliver from your shop.</Typography>
                </Box>
              ) : shop ? (
                <Typography sx={{ fontSize: 13, color: 'error.main', mb: 1.5 }}>
                  We could not find your address on the map. Please check your address and PIN code in Profile.
                </Typography>
              ) : null}
              {bandRows.map((r, idx) => (
                <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <TextField size="small" type="number" label="Distance (km)" value={r.km} sx={{ flex: 1, ...GREEN_FOCUS }} inputProps={{ min: 0.5, max: 100, step: 0.5 }}
                    onChange={(e) => setBandRows((p) => p.map((x, i) => (i === idx ? { ...x, km: e.target.value } : x)))} />
                  {sellerShipOn && (
                    <TextField size="small" type="number" label="Your charge ₹" placeholder="0 = none" value={r.charge} sx={{ width: 140, ...GREEN_FOCUS }}
                      onChange={(e) => setBandRows((p) => p.map((x, i) => (i === idx ? { ...x, charge: e.target.value } : x)))} />
                  )}
                  {bandRows.length > 1 && (
                    <IconButton size="small" onClick={() => setBandRows((p) => p.filter((_, i) => i !== idx))}><CloseIcon fontSize="small" /></IconButton>
                  )}
                </Box>
              ))}
              <Button size="small" onClick={() => setBandRows((p) => [...p, { km: '', charge: '' }])} sx={{ color: QUICK_COLOR, mb: 1 }}>+ Add another distance</Button>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                {sellerShipOn ? 'You deliver yourself, so customers pay only your charge for their distance. Example: 5 km = ₹10, 10 km = ₹20. Leave empty or 0 for free delivery.' : 'Your own delivery charge is turned off by admin right now.'}
              </Typography>
            </Box>
          ) : (
            <Box>
              <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 1.5 }}>
                Optional. Your distance already covers the areas near your shop. To also deliver outside that distance, choose a district and tick its PIN codes. You can skip this page.
              </Typography>
              {renderPinPicker(setupPick, setSetupPick, 'No extra PIN codes selected.')}
            </Box>
          )}
          {setupError && <Typography sx={{ color: 'error.main', fontSize: 13, mt: 1.5 }}>{setupError}</Typography>}
        </DialogContent>
        <DialogActions>
          {shipMode === 'platform' ? (
            <>
              <Button onClick={() => setSetupOpen(false)} disabled={quickSaving} sx={GREEN_TEXT_BTN}>Cancel</Button>
              <Button variant="contained" onClick={submitSetup} disabled={quickSaving || !platformReady} sx={{ bgcolor: QUICK_COLOR, '&:hover': { bgcolor: QUICK_COLOR } }}>
                {setupFromToggle ? 'Save & turn ON' : 'Save'}
              </Button>
            </>
          ) : setupStep === 0 ? (
            <Button variant="contained" disabled={!distanceReady} onClick={() => setSetupStep(1)}
              sx={{ bgcolor: QUICK_COLOR, '&:hover': { bgcolor: QUICK_COLOR } }}>Next</Button>
          ) : (
            <>
              <Button onClick={() => setSetupStep(0)} disabled={quickSaving} sx={GREEN_TEXT_BTN}>Back</Button>
              <Button onClick={() => setSetupOpen(false)} disabled={quickSaving} sx={GREEN_TEXT_BTN}>Cancel</Button>
              <Button variant="contained" onClick={submitSetup} disabled={quickSaving || !distanceReady} sx={{ bgcolor: QUICK_COLOR, '&:hover': { bgcolor: QUICK_COLOR } }}>
                {setupFromToggle ? 'Save & turn ON' : 'Save'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
      <Toast />
    </Box>
  );
};

export default SellerLayout;
