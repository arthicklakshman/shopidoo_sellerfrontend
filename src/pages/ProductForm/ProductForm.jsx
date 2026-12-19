import { useState, useEffect, useMemo, useRef, useCallback, Fragment } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box, Grid, Card, CardContent, Typography, TextField, Button,
  FormControl, InputLabel, Select, MenuItem, Alert, CircularProgress,
  IconButton, Chip, Divider, RadioGroup, FormControlLabel, Radio, Stack,
  Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Checkbox, ListItemText, Avatar, Tooltip, Autocomplete,
  Dialog, DialogTitle, DialogContent, DialogActions, FormHelperText
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useDispatch, useSelector } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice';
import { sellerService } from '../../services/seller.service';
import { getAssetUrl } from '../../utils/getAssetUrl';
import { getErrorMessage } from '../../utils/getErrorMessage';
import { getDeliverySummary } from '../../utils/shipping';
import api from '../../services/api';
import { validateImage, IMAGE_RULES } from '../../utils/imageValidator';
import { fetchSettingsOnce } from '../../utils/settingsCache';
import { normalizeCommissionSlabs, calculateUnitCommission, getCommissionPercentForPrice } from '../../utils/commission';
import SettlementBreakdown, { calculateSettlement } from "../../components/shared/SettlementBreakdown/SettlementBreakdown";
import PincodeRulesEditor from './PincodeRulesEditor';
import { Collapse } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
// ─── Commission hint hook ─────────────────────────────────────────────────
// Returns the platform fee in ₹ for this price, plus the percentage it came
// from: fee = (price × matching slab %) / 100.
function useCommissionHint(price) {
  const [commission, setCommission] = useState(null);
  const [commissionPercent, setCommissionPercent] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (price == null || price === '' || isNaN(Number(price)) || Number(price) <= 0) {
      setCommission(null);
      setCommissionPercent(null);
      return;
    }
    setLoading(true);
    fetchSettingsOnce()
      .then(raw => {
        const slabs = normalizeCommissionSlabs(raw?.commissionSlabs);
        if (!slabs.length) {
          setCommission(null);
          setCommissionPercent(null);
          return;
        }
        const percent = getCommissionPercentForPrice(price, slabs);
        setCommissionPercent(percent || null);
        setCommission(percent ? calculateUnitCommission(price, slabs) : null);
      })
      .catch(() => { setCommission(null); setCommissionPercent(null); })
      .finally(() => setLoading(false));
  }, [price]);

  return { commission, commissionPercent, loading };
}


const emptyForm = {
  name: '',
  description: '',
  price: '',
  compare_price: '',
  stock_quantity: '',
  sku: '',
  hsn_code: '',
  condition: 'new',
  category_id: '',
  subcategory_id: '',

  // Custom category hierarchy
  custom_category: '',
  custom_subcategory: '',
  custom_product_type: '',

  delivery_type: 'free',
  delivery_charge: '',
  free_delivery_min_order: '',
  express_delivery_charge: '',
  weight: '',
  length: '',
  breadth: '',
  height: '',
  product_weight: '',
  product_length: '',
  product_breadth: '',
  product_height: '',
  gst_rate: '',
  warranty_type: '',
  warranty_duration: '',
  warranty_duration_unit: 'months',
  warranty_description: ''
};

const MAX_PRODUCT_IMAGES = 6;
const menuPropsDownward = {
  anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
  transformOrigin: { vertical: 'top', horizontal: 'left' },
  disableScrollLock: true,
  slotProps: {
    paper: {
      style: { maxHeight: 300, marginTop: 4 },
    },
  },
};

const primaryButtonStyle = {
  background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
  color: '#000',
  fontWeight: 700,
  '&:hover': {
    background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
    color: '#000',
    opacity: 0.9,
  },
};

const secondaryButtonStyle = {
  borderColor: '#0FB9B1',
  color: '#0FB9B1',
  fontWeight: 600,
  '&:hover': {
    borderColor: '#0B8457',
    color: '#0B8457',
    backgroundColor: 'rgba(15, 185, 177, 0.08)',
  },
};

const formFocusStyles = {
  '& .MuiOutlinedInput-root': {
    '&.Mui-focused fieldset': { borderColor: '#0FB9B1' },
  },
  '& .MuiInputLabel-root.Mui-focused': { color: '#0FB9B1' },
  '& .MuiRadio-root.Mui-checked': { color: '#0FB9B1' },
  '& .MuiCheckbox-root.Mui-checked': { color: '#0FB9B1' },
  '& .MuiSwitch-switchBase.Mui-checked': { color: '#0FB9B1' },
  '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#0FB9B1' },
};

// ─── Helpers ─────────────────────────────────────────────────────────────
const createColorGroup = (color = '', defaults = {}) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  color,
  sizes: [],
});

const emptySizeVariant = (defaults = {}) => ({
  size: '',
  stock_quantity: 0,
  price: defaults.price || '',
  compare_price: defaults.compare_price || '',
  sku: '',
});

// Compare price is the MRP, so a variant's selling price can never exceed it.
// Mirrors the MRP rule enforced on the main pricing section.
const getVariantMrpError = (price, comparePrice) => {
  if (comparePrice === '' || comparePrice === null || comparePrice === undefined) return null;
  const mrp = parseFloat(comparePrice);
  const selling = parseFloat(price);
  if (isNaN(mrp) || isNaN(selling)) return null;
  if (selling > mrp) {
    return `Price cannot exceed Compare price (₹${mrp.toLocaleString('en-IN')})`;
  }
  return null;
};

// Field labels used by validation messages so each one names its exact input.
const PRODUCT_DIM_LABELS = {
  product_weight: 'Product Weight (kg)',
  product_length: 'Product Length (L, in cm)',
  product_breadth: 'Product Breadth (B, in cm)',
  product_height: 'Product Height (H, in cm)',
};

const normalizeCategoryText = (value) => String(value || '').toLowerCase().trim();

const isColorAttributeName = (name) => ['color', 'colour'].includes(normalizeCategoryText(name));

const isSizeLikeAttributeName = (name) => {
  const normalized = normalizeCategoryText(name);
  return normalized === 'size' || normalized.includes('size') || normalized.includes('age group');
};

const variantAttrKeysEquivalent = (k1, k2) => {
  const n1 = normalizeCategoryText(k1);
  const n2 = normalizeCategoryText(k2);
  if (!n1 || !n2) return false;
  if (n1 === n2) return true;
  if (isColorAttributeName(n1) && isColorAttributeName(n2)) return true;
  if (isSizeLikeAttributeName(n1) && isSizeLikeAttributeName(n2)) return true;
  return false;
};

const findVariantValuesByAttrName = (attrMap, attrName) => {
  if (!attrMap || !attrName) return [];
  if (Array.isArray(attrMap[attrName])) return attrMap[attrName];
  const matchedKey = Object.keys(attrMap).find(k => variantAttrKeysEquivalent(k, attrName));
  return matchedKey && Array.isArray(attrMap[matchedKey]) ? attrMap[matchedKey] : [];
};

const getVariantValue = (variant, matcher) => {
  const attrs = variant?.variant_attributes || {};
  const predicate = typeof matcher === 'function'
    ? matcher
    : (attrName) => matcher.includes(normalizeCategoryText(attrName));
  const key = Object.keys(attrs).find(predicate);
  return key ? attrs[key] : '';
};
const variantAttributesMatch = (a, b) => {
  const keysA = Object.keys(a || {});
  const keysB = Object.keys(b || {});
  if (keysA.length !== keysB.length) return false;
  return keysA.every((kA) => {
    const kB = keysB.find((candidate) => variantAttrKeysEquivalent(kA, candidate));
    return Boolean(kB) && String(a[kA]) === String(b[kB]);
  });
};

const groupFashionVariants = (flatVariants = []) => {
  const groups = new Map();
  flatVariants.forEach(variant => {
    const color = getVariantValue(variant, isColorAttributeName);
    const size = getVariantValue(variant, isSizeLikeAttributeName);
    if (!color || !size) return;
    if (!groups.has(color)) groups.set(color, createColorGroup(color));
    groups.get(color).sizes.push({
      id: variant.id,
      size,
      stock_quantity: variant.stock_quantity ?? 0,
      price: variant.price ?? '',
      compare_price: variant.compare_price ?? '',
      sku: variant.sku || '',
      image_url: variant.image_url || '',
    });
  });
  return Array.from(groups.values());
};

const flattenCategories = (list, depth = 0, parent = null) => {
  const result = [];
  for (const cat of list) {
    const flatCategory = {
      id: cat.id, name: cat.name, slug: cat.slug,
      category_type: cat.category_type,
      parent_id: cat.parent_id ?? parent?.id ?? null,
      parent_name: parent?.name || null,
      parent_slug: parent?.slug || null,
      parent_category_type: parent?.category_type || null,
      depth,
    };
    result.push(flatCategory);
    if (cat.children?.length) result.push(...flattenCategories(cat.children, depth + 1, flatCategory));
  }
  return result;
};

const categoryHasAny = (category, matchers) => {
  const haystack = [
    category?.category_type, category?.name, category?.slug,
    category?.parent_category_type, category?.parent_name, category?.parent_slug,
  ].map(normalizeCategoryText).join(' ');
  return matchers.some(matcher => haystack.includes(normalizeCategoryText(matcher)));
};

const emptyCustomSpec = () => ({ name: '', value: '', is_custom: true });

const VOLUME_UNITS = ['ml', 'L'];
const WEIGHT_UNITS = ['g', 'kg'];

const isVolumeAttribute = (name) => {
  const n = normalizeCategoryText(name);
  return n === 'volume' || n.includes('volume') || n.includes('capacity');
};

const isWeightAttribute = (name) => {
  const n = normalizeCategoryText(name);
  return n === 'weight' || n.includes('weight');
};



// ─── Sub-components ─────────────────────────────────────────────────────────
const CustomSpecsEditor = ({ customSpecs, onChange, onAdd, onRemove }) => (
  <Box>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
      <Typography variant="body2" fontWeight={600}>Custom Attributes</Typography>
      <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={onAdd} sx={secondaryButtonStyle}>
        Add Custom Attribute
      </Button>
    </Box>
    <Stack spacing={1.5}>
      {customSpecs.map((spec, index) => (
        <Grid container spacing={1.5} key={index}>
          <Grid item xs={12} sm={5}>
            <TextField label="Attribute" value={spec.name || ''} onChange={onChange(index, 'name')} fullWidth />
          </Grid>
          <Grid item xs={12} sm={5}>
            <TextField label="Value" value={spec.value || ''} onChange={onChange(index, 'value')} fullWidth />
          </Grid>
          <Grid item xs={12} sm={2}>
            <Button color="error" onClick={() => onRemove(index)} fullWidth sx={{ height: '100%' }}>Remove</Button>
          </Grid>
        </Grid>
      ))}
      {customSpecs.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          Add one-off details like warranty, package contents, or regional variants.
        </Typography>
      )}
    </Stack>
  </Box>
);

const VariantImageUpload = ({ url, onUpload, onRemove }) => {
  const [loading, setLoading] = useState(false);
  const inputId = useMemo(() => `variant-image-upload-${Math.random().toString(36).substr(2, 9)}`, []);
  const dispatch = useDispatch();

  const handleChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const validFile = await validateImage(file, 'product');
      setLoading(true);
      const formData = new FormData();
      formData.append('image', validFile);

      const { data } = await sellerService.uploadImage(formData, 'product');
      onUpload(data.data.url);
    } catch (err) {
      dispatch(showToast({ message: getErrorMessage(err), severity: 'error' }));
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };


  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <input accept="image/*" style={{ display: 'none' }} id={inputId} type="file" onChange={handleChange} />
      <label htmlFor={inputId}>
        <Tooltip title={url ? 'Click to change' : 'Upload Image'}>
          <Box sx={{ position: 'relative', cursor: 'pointer' }}>
            <Avatar src={getAssetUrl(url)} variant="rounded" sx={{ width: 40, height: 40, border: '1px solid', borderColor: 'divider' }}>
              {loading ? <CircularProgress size={20} /> : <CloudUploadIcon fontSize="small" />}
            </Avatar>
          </Box>
        </Tooltip>
      </label>
      {url && (
        <IconButton size="small" color="error" onClick={onRemove}>
          <DeleteIcon fontSize="small" />
        </IconButton>
      )}
    </Box>
  );
};

// ─── Commission Badge ─────────────────────────────────────────────────────
const CommissionBadge = ({ price }) => {
  const { commission, loading } = useCommissionHint(price);

  if (!price || Number(price) <= 0) return null;
  if (loading) return (
    <Box mt={0.75} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <CircularProgress size={10} sx={{ color: '#0B8457' }} />
      <Typography fontSize={11} color="text.secondary">Calculating commission...</Typography>
    </Box>
  );
  if (commission === null) return null;

  return (
    <Box
      mt={0.75} px={1.5} py={0.6}
      sx={{
        background: 'linear-gradient(135deg, #e6f7f4, #d4f0ec)',
        borderRadius: 1.5,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        border: '1px solid #b2e4df',
      }}
    >
      <InfoOutlinedIcon sx={{ fontSize: 13, color: '#0B8457' }} />
      <Typography fontSize={12} color="#0B8457" fontWeight={700}>
        Platform fees for this price: ₹{commission}
      </Typography>
    </Box>
  );
};
// ─── Compact per-variant Net Payout hint ──────────────────────────────────
function VariantNetPayout({ price, gstRate, isEnrollmentSeller = false }) {
  const { commission, loading: commissionLoading } = useCommissionHint(price);
  const [rates, setRates] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    fetchSettingsOnce()
      .then(raw => {
        setRates({
          razorpayFeeRate: Number(raw?.gatewayFee ?? 0),
          gstRate: Number(raw?.gst ?? 0),
          tcsRate: Number(raw?.tcsRate ?? 1),
        });
      })
      .catch(() => setRates(null));
  }, []);

  const numericPrice = Number(price);
  if (!numericPrice || numericPrice <= 0) return null;
  if (!rates || commissionLoading || commission === null) {
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
        Calculating payout...
      </Typography>
    );
  }

  const effectiveTcsRate = isEnrollmentSeller ? 0 : rates.tcsRate;
  const effectiveGstRate = isEnrollmentSeller ? 0 : (Number(gstRate) || 0);

  const s = calculateSettlement(
    numericPrice,
    rates.razorpayFeeRate,
    rates.gstRate,
    commission,
    effectiveGstRate,
    effectiveTcsRate
  );

  const fmt = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);

  return (
    <Box sx={{ mt: 0.5 }}>
      <Box
        onClick={() => setExpanded(v => !v)}
        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
      >
        <Typography variant="caption" sx={{ color: s.netPayout >= 0 ? 'success.main' : 'error.main', fontWeight: 700 }}>
          Net payout: {fmt(s.netPayout)}
        </Typography>
        <ExpandMoreIcon
          fontSize="inherit"
          sx={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.15s', fontSize: 14, color: 'text.secondary' }}
        />
      </Box>
      <Collapse in={expanded}>
        <Box sx={{ mt: 0.5, p: 1, borderRadius: 1.5, bgcolor: 'action.hover', display: 'flex', flexDirection: 'column', gap: 0.3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="caption" color="text.secondary">Order amount</Typography>
            <Typography variant="caption">{fmt(s.orderAmount)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="caption" color="text.secondary">Gateway fee ({rates.razorpayFeeRate}%)</Typography>
            <Typography variant="caption" color="error.main">-{fmt(s.razorpayFee)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="caption" color="text.secondary">GST on fee ({rates.gstRate}%)</Typography>
            <Typography variant="caption" color="error.main">-{fmt(s.razorpayGst)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="caption" color="text.secondary">Platform fee</Typography>
            <Typography variant="caption" color="error.main">-{fmt(s.commission)}</Typography>
          </Box>
          {!isEnrollmentSeller && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary">TCS ({rates.tcsRate}%)</Typography>
              <Typography variant="caption" color="error.main">-{fmt(s.tcs)}</Typography>
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────
const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
  "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
  "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"
];

const OTHER_CATEGORY = { id: 'other', name: 'Other (Specify Custom Category)' };

// Shipping rules come back from the API with optional nested pincode_rules. Older
// products have none, so the field is normalized to an empty array either way.
const normalizeLoadedShippingRules = (rules) =>
  (Array.isArray(rules) ? rules : []).map((rule) => ({
    ...rule,
    pincode_rules: (Array.isArray(rule.pincode_rules) ? rule.pincode_rules : []).map((group) => ({
      district: group.district || '',
      pincodes: Array.isArray(group.pincodes) ? group.pincodes.map(String) : [],
      delivery_charge:
        group.delivery_charge === null || group.delivery_charge === undefined
          ? ''
          : String(Number(group.delivery_charge)),
    })),
  }));

// Drops incomplete pincode groups (no district, no pincodes) so a half-filled row
// never reaches the backend and never shadows the state charge.
const buildShippingRulesPayload = (rules) =>
  (Array.isArray(rules) ? rules : [])
    .filter((rule) => rule.state)
    .map((rule) => ({
      ...rule,
      pincode_rules: (Array.isArray(rule.pincode_rules) ? rule.pincode_rules : [])
        .filter((group) => group.district && Array.isArray(group.pincodes) && group.pincodes.length)
        .map((group) => ({
          district: group.district,
          pincodes: group.pincodes,
          delivery_charge: parseFloat(group.delivery_charge || 0) || 0,
        })),
    }));

export const isEnrollmentUser = (user) => {
  if (!user || typeof user !== 'object') return false;
  if (user.gstType === 'enrollment_id') return true;
  if (Boolean(user.gstEnrollmentId)) return true;
  if (user.gst_type === 'enrollment_id') return true;
  if (Boolean(user.gst_enrollment_id)) return true;
  const gstNum = String(user.gstNumber || user.gst_number || '').trim();
  if (/^[0-9]{15,16}$/.test(gstNum)) return true;
  return false;
};

export const getCachedSellerGstType = (sellerId) => {
  try {
    if (sellerId) {
      const specific = localStorage.getItem(`seller_gst_type_${sellerId}`);
      if (specific) return specific;
    }
    const general = localStorage.getItem('seller_gst_type');
    if (general) return general;

    const raw = localStorage.getItem('sellerUser');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isEnrollmentUser(parsed)) return 'enrollment_id';
      if (parsed.gstType) return parsed.gstType;
    }

    const rawStep2 = localStorage.getItem('onboarding_step_2');
    if (rawStep2) {
      const parsedStep2 = JSON.parse(rawStep2);
      if (isEnrollmentUser(parsedStep2)) return 'enrollment_id';
      if (parsedStep2.gstType) return parsedStep2.gstType;
    }
  } catch {}
  return null;
};

const ProductForm = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const authUser = useSelector((state) => state.auth?.user);

  const [sellerProfile, setSellerProfile] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('sellerUser') || '{}');
      return { ...stored, ...(authUser || {}) };
    } catch {
      return authUser || {};
    }
  });

  const isEnrollmentSeller = useMemo(() => {
    const cachedType = getCachedSellerGstType(authUser?.id || sellerProfile?.id);
    if (cachedType === 'enrollment_id') return true;
    if (isEnrollmentUser(authUser)) return true;
    if (isEnrollmentUser(sellerProfile)) return true;
    try {
      const stored = JSON.parse(localStorage.getItem('sellerUser') || '{}');
      if (isEnrollmentUser(stored)) return true;
    } catch {}
    return false;
  }, [authUser, sellerProfile]);

  const isGstProfileResolved = useMemo(() => {
    const cachedType = getCachedSellerGstType(authUser?.id || sellerProfile?.id);
    if (cachedType) return true;
    if (authUser?.gstType || authUser?.gstEnrollmentId || authUser?.gstNumber) return true;
    if (sellerProfile?.gstType || sellerProfile?.gstEnrollmentId || sellerProfile?.gstNumber) return true;
    try {
      const stored = JSON.parse(localStorage.getItem('sellerUser') || '{}');
      if (stored?.gstType || stored?.gstEnrollmentId || stored?.gstNumber) return true;
    } catch {}
    return false;
  }, [authUser, sellerProfile]);

  const [shippingPreference, setShippingPreference] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('sellerUser') || '{}')?.shippingPreference || authUser?.shippingPreference || 'platform';
    } catch {
      return authUser?.shippingPreference || 'platform';
    }
  });

  const [form, setForm] = useState(() => {
    const cachedType = getCachedSellerGstType(authUser?.id);
    const initialIsEnrollment = cachedType === 'enrollment_id' || isEnrollmentUser(authUser);
    return initialIsEnrollment ? { ...emptyForm, gst_rate: 0 } : emptyForm;
  });
  const [productTypeId, setProductTypeId] = useState('');
  const resolvedProductTypeRef = useState({ done: false })[0];

  useEffect(() => {
    import('../../services/api').then(({ default: api }) => {
      try {
        const sellerId = authUser?.id || JSON.parse(localStorage.getItem('sellerUser') || '{}')?.id;
        if (sellerId) {
          api.get(`/seller/${sellerId}`).then(({ data }) => {
            if (data.success && data.data) {
              setShippingPreference(data.data.shippingPreference || 'platform');
              setSellerProfile(data.data);
              const gstType = data.data.gstType || (isEnrollmentUser(data.data) ? 'enrollment_id' : 'gstin');
              try {
                localStorage.setItem('seller_gst_type', gstType);
                localStorage.setItem(`seller_gst_type_${sellerId}`, gstType);
                const current = JSON.parse(localStorage.getItem('sellerUser') || '{}');
                localStorage.setItem('sellerUser', JSON.stringify({ ...current, ...data.data, gstType }));
              } catch {}
            }
          }).catch(err => {
            console.error('Failed to fetch seller profile for shipping preference', err);
          });
        }
      } catch (e) {
        console.error(e);
      }
    });
  }, [authUser?.id]);

  useEffect(() => {
    if (isEnrollmentSeller) {
      setForm((prev) => (prev.gst_rate === 0 ? prev : { ...prev, gst_rate: 0 }));
    }
  }, [isEnrollmentSeller]);


  const [categories, setCategories] = useState([]);
  const [categoryAttributes, setCategoryAttributes] = useState([]);
  const [loadedAttrKey, setLoadedAttrKey] = useState('');
  const [attributeValues, setAttributeValues] = useState({});
  const [variantAttributeValues, setVariantAttributeValues] = useState({});
  const variantInputTouchedRef = useRef(false);
  const [variants, setVariants] = useState([]);
  const [colorGroups, setColorGroups] = useState([]);
  const [customSpecs, setCustomSpecs] = useState([]);
  const [shippingRules, setShippingRules] = useState([]);
  const [expandedPincodeRules, setExpandedPincodeRules] = useState({});
  // Enrollment ID sellers are intrastate-only, so their one allowed shipping rule is
  // pinned to the state on their seller profile. Matched against INDIAN_STATES so the
  // label is spelled the same way a GSTIN seller would have picked it.
  const lockedSellerState = useMemo(() => {
    if (!isEnrollmentSeller) return '';
    const raw = sellerProfile?.state || authUser?.state || '';
    if (!raw) return '';
    const key = (s) => String(s).toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]/g, '');
    return INDIAN_STATES.find((st) => key(st) === key(raw)) || String(raw).trim();
  }, [isEnrollmentSeller, sellerProfile, authUser]);

  const lockedStateRule = useMemo(
    () => shippingRules.find((r) => r.state === lockedSellerState) || null,
    [shippingRules, lockedSellerState]
  );

  // Keep exactly one rule for the locked state, mirroring the product's own delivery
  // settings. It is only a container for pincode overrides, so the state tier always
  // resolves to the same amount as the default charge and never surprises the seller.
  useEffect(() => {
    if (!isEnrollmentSeller || shippingPreference !== 'self' || !lockedSellerState) return;
    setShippingRules((prev) => {
      const existing = prev.find((r) => r.state === lockedSellerState) || prev[0];
      const next = {
        state: lockedSellerState,
        delivery_type: form.delivery_type || 'fixed',
        delivery_charge: form.delivery_type === 'free' ? '' : (form.delivery_charge ?? ''),
        free_delivery_min_order:
          form.delivery_type === 'conditional' ? (form.free_delivery_min_order ?? '') : '',
        pincode_rules: existing?.pincode_rules || [],
      };
      const unchanged =
        prev.length === 1 &&
        prev[0].state === next.state &&
        prev[0].delivery_type === next.delivery_type &&
        String(prev[0].delivery_charge ?? '') === String(next.delivery_charge ?? '') &&
        String(prev[0].free_delivery_min_order ?? '') === String(next.free_delivery_min_order ?? '') &&
        prev[0].pincode_rules === next.pincode_rules;
      return unchanged ? prev : [next];
    });
  }, [
    isEnrollmentSeller,
    shippingPreference,
    lockedSellerState,
    shippingRules,
    form.delivery_type,
    form.delivery_charge,
    form.free_delivery_min_order,
  ]);
  const [images, setImages] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [colorFiles, setColorFiles] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const [imageErrs, setImageErrs] = useState([]);
  const [nameError, setNameError] = useState('');

  // ── Field-level validation plumbing ───────────────────────────────────
  // Every mandatory check names the exact input that failed, highlights it
  // inline and scrolls it into view. The checks themselves are unchanged.
  const [fieldErrors, setFieldErrors] = useState({});
  const fieldRefs = useRef({});

  const registerField = useCallback((key) => (node) => {
    if (node) fieldRefs.current[key] = node;
    else delete fieldRefs.current[key];
  }, []);

  const focusField = useCallback((key) => {
    const node = fieldRefs.current[key];
    if (!node) return;
    // For real inputs, centre the whole field (label + helper text) in view;
    // section anchors (a heading) are already the right thing to scroll to.
    const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName);
    const anchor = (isInput && typeof node.closest === 'function')
      ? (node.closest('.MuiFormControl-root') || node)
      : node;
    try {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      anchor.scrollIntoView();
    }
    if (typeof node.focus === 'function') {
      window.setTimeout(() => {
        try { node.focus({ preventScroll: true }); } catch { node.focus(); }
      }, 350);
    }
  }, []);

  // Shows the summary (alert + toast), marks the offending input and jumps to it.
  const failValidation = useCallback((key, message) => {
    setError(message);
    setFieldErrors(key ? { [key]: message } : {});
    dispatch(showToast({ message, severity: 'error' }));
    if (key) focusField(key);
  }, [dispatch, focusField]);

  const clearFieldError = useCallback((key) => {
    setFieldErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // ── Description editor (expanded modal) ───────────────────────────────
  const [descDialogOpen, setDescDialogOpen] = useState(false);
  const [descDraft, setDescDraft] = useState('');

  // Dynamic helper strings for UI rendering
  const formatBytes = (bytes) => {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1).replace('.0', '')} MB`;
    }
    return `${Math.round(bytes / 1024)} KB`;
  };

  const productRules = IMAGE_RULES?.product || {};
  const productSizeReq = productRules.minSize && productRules.minSize > 0
    ? `${formatBytes(productRules.minSize)} - ${formatBytes(productRules.maxSize)}`
    : `Max ${formatBytes(productRules.maxSize || 5242880)}`;
  const productDimReq = `Min ${productRules.minWidth || 500}x${productRules.minHeight || 500}px (1:1 Ratio)`;

  // ── Hooks must all be at top level, before any early returns ──
  const { commission } = useCommissionHint(form.price);
  const mrpWarning = useMemo(() => {
    const selling = parseFloat(form.price) || 0;
    if (form.compare_price === '' || form.compare_price === null || form.compare_price === undefined) {
      return null;
    }

    const mrp = parseFloat(form.compare_price);
    if (isNaN(mrp)) return null;

    if (mrp <= selling) {
      return `MRP must be greater than Selling Price (₹${selling.toLocaleString('en-IN')})`;
    }
    return null;
  }, [form.price, form.compare_price]);

  const variantAttributes = useMemo(() => categoryAttributes.filter(a => a.is_variant), [categoryAttributes]);
  const colorAttribute = useMemo(() => variantAttributes.find(a => isColorAttributeName(a.name)), [variantAttributes]);
  const sizeAttribute = useMemo(() => variantAttributes.find(a => isSizeLikeAttributeName(a.name)), [variantAttributes]);

  const currentCategory = useMemo(() => {
    const catId = productTypeId || form.subcategory_id || form.category_id;
    return categories.find(c => Number(c.id) === Number(catId));
  }, [categories, form.category_id, form.subcategory_id, productTypeId]);

   const categoryOptions = useMemo(
    () => [...categories.filter(c => c.depth === 0), OTHER_CATEGORY],
    [categories]
  ); 
  const isOthersCat = (c) => ['others', 'other'].includes(String(c?.name || '').trim().toLowerCase());
const selectedSubcategory = categories.find(c => Number(c.id) === Number(form.subcategory_id));
const selectedProductType = categories.find(c => Number(c.id) === Number(productTypeId));
const subIsOthers = isOthersCat(selectedSubcategory);
const typeIsOthers = isOthersCat(selectedProductType);

  const isFashionVariantCategory = useMemo(() => {
    // No Color/Size attributes configured on this category at all → this is
    // NOT a fashion-variant product, it's just a category with no attributes
    // set up yet. (Returning true here would make every attribute-less
    // category render an empty "fashion variant" UI, which is confusing.)
    if (!colorAttribute || !sizeAttribute) return false;
    return categoryHasAny(currentCategory, [
      'fashion', 'clothing', 'apparel', 'footwear', 'shoe',
      'sports clothing', 'kids clothing', 'kids-clothing',
    ]);
  }, [colorAttribute, sizeAttribute, currentCategory]);

  const hasSpecifications = useMemo(() => {
    return categoryAttributes.some(
      a =>
        !(isFashionVariantCategory && a.is_variant) &&
        a.name.trim().toLowerCase() !== 'fabric'
    );
  }, [categoryAttributes, isFashionVariantCategory]);
  const hasVariants = isFashionVariantCategory
    ? colorGroups.length > 0
    : variants.length > 0;
  const specificationAttributes = useMemo(() => {
    return categoryAttributes.filter(
      a =>
        !(isFashionVariantCategory && a.is_variant) &&
        a.name.trim().toLowerCase() !== 'fabric'
    );
  }, [categoryAttributes, isFashionVariantCategory]);

  const uniqueColors = useMemo(() => {
    if (isFashionVariantCategory) return colorGroups.map(g => g.color).filter(Boolean);
    const colors = new Set();
    variants.forEach(v => {
      const color = v.variant_attributes?.Color || v.variant_attributes?.Colour;
      if (color) colors.add(color);
    });
    return Array.from(colors);
  }, [colorGroups, isFashionVariantCategory, variants]);

  useEffect(() => {
    sellerService.getCategories().then(({ data }) => {
      setCategories(flattenCategories(data.data || []));
    }).catch(() => { });

    if (isEdit) {
      import('../../services/api').then(({ default: api }) =>
        api.get(`/products/${id}`).then(({ data }) => {
          const p = data.data;
          setForm({
            name: p.name || '',
            description: p.description || '',
            price: p.price || '',
            compare_price: p.compare_price || '',
            stock_quantity: p.stock_quantity ?? '',
            sku: p.sku || '',
            condition: p.condition || 'new',
            category_id: p.category_id != null ? Number(p.category_id) : (p.custom_category ? 'other' : ''),
            subcategory_id: p.subcategory_id != null ? Number(p.subcategory_id) : '',
            delivery_type: p.delivery_type || 'free',
            delivery_charge: p.delivery_charge || '',
            free_delivery_min_order: p.free_delivery_min_order || '',
            express_delivery_charge: p.express_delivery_charge || '',
            weight: p.weight || '',
            length: p.length || '',
            breadth: p.breadth || '',
            height: p.height || '',
            product_weight: p.product_weight || '',
            product_length: p.product_length || '',
            product_breadth: p.product_breadth || '',
            product_height: p.product_height || '',
            hsn_code: p.hsn_code || '',
            gst_rate: p.gst_rate != null ? String(p.gst_rate) : '',
            custom_category: p.custom_category || '',
            custom_subcategory: p.custom_subcategory || '',
            custom_product_type: p.custom_product_type || '',
            warranty_type: p.warranty_type || '',
            warranty_duration: p.warranty_duration || '',
            warranty_duration_unit: p.warranty_duration_unit || 'months',
            warranty_description: p.warranty_description || '',
          });
          setProductTypeId(p.product_type_id != null ? Number(p.product_type_id) : '');
          setAttributeValues(
            (p.specifications || []).reduce((acc, spec) => {
              if (spec.attribute_id && !spec.is_variant) acc[String(spec.attribute_id)] = spec.value || '';
              return acc;
            }, {})
          );
          if (p.variants && p.variants.length > 0) {
            variantInputTouchedRef.current = false;
            setVariants(p.variants);
            setColorGroups(groupFashionVariants(p.variants));
            const reconstructedVariantAttrs = {};
            p.variants.forEach(v => {
              Object.entries(v.variant_attributes || {}).forEach(([key, val]) => {
                if (!reconstructedVariantAttrs[key]) reconstructedVariantAttrs[key] = new Set();
                reconstructedVariantAttrs[key].add(val);
              });
            });
            const formattedVariantAttrs = {};
            Object.keys(reconstructedVariantAttrs).forEach(k => {
              formattedVariantAttrs[k] = Array.from(reconstructedVariantAttrs[k]);
            });
            setVariantAttributeValues(formattedVariantAttrs);
          } else {
            variantInputTouchedRef.current = false;
            setVariants([]);
            setColorGroups([]);
            setVariantAttributeValues({});
          }
          setCustomSpecs((p.specifications || []).filter(spec => spec.is_custom || (!spec.attribute_id && !spec.is_variant)));
          setShippingRules(normalizeLoadedShippingRules(p.shipping_rules));
          setImages(p.images || []);
        }).finally(() => setLoading(false))
      );
    } else {
      const cachedType = getCachedSellerGstType(authUser?.id);
      const isEnroll = cachedType === 'enrollment_id' || isEnrollmentUser(authUser);
      setForm(isEnroll ? { ...emptyForm, gst_rate: 0 } : emptyForm);
      setProductTypeId('');
      setAttributeValues({});
      setVariantAttributeValues({});
      setVariants([]);
      setColorGroups([]);
      setCustomSpecs([]);
      setShippingRules([]);
      setImages([]);
      setNewFiles([]);
      setColorFiles({});
      variantInputTouchedRef.current = false;
      setCategoryAttributes([]);
      setLoadedAttrKey('');
      setError('');
      setNameError('');
      setLoading(false);
    }
  }, [id]);

  const currentAttrKey = `${form.category_id || ''}:${form.subcategory_id || ''}:${productTypeId || ''}`;
  const attributesReady = Boolean(form.category_id) && loadedAttrKey === currentAttrKey;

  useEffect(() => {
    let isCurrent = true;
    const attrKey = `${form.category_id || ''}:${form.subcategory_id || ''}:${productTypeId || ''}`;

    const loadAttributes = async () => {
      // Keep existing attributes while loading.
      // Do NOT immediately clear them.

      const idsToTry = [
        productTypeId,
        form.subcategory_id,
        form.category_id,
      ]
        .filter(Boolean)
        .filter((id, index, arr) => arr.indexOf(id) === index);

      if (!idsToTry.length || idsToTry.includes('other')) {
        if (isCurrent) {
          setCategoryAttributes([]);
          setLoadedAttrKey(attrKey);
        }
        return;
      }

      try {
        let foundAttributes = [];

        for (const categoryId of idsToTry) {
          try {
            const { data } = await sellerService.getCategoryAttributes(categoryId);

            const attributes = Array.isArray(data?.data)
              ? data.data
              : [];

            console.log(
              'CATEGORY ATTRIBUTES:',
              categoryId,
              attributes
            );

            if (attributes.length > 0) {
              foundAttributes = attributes;
              break;
            }
          } catch (err) {
            console.warn(
              `Failed to load attributes for category ${categoryId}`,
              err
            );
          }
        }

        if (!isCurrent) return;

        setCategoryAttributes(foundAttributes);
        setLoadedAttrKey(attrKey);
      } catch (err) {
        if (!isCurrent) return;

        console.error('CATEGORY ATTRIBUTES ERROR:', err);

        // Don't unnecessarily destroy existing attributes
        setCategoryAttributes(prev => prev);
        setLoadedAttrKey(attrKey);
      }
    };

    loadAttributes();

    return () => {
      isCurrent = false;
    };
  }, [
    form.category_id,
    form.subcategory_id,
    productTypeId,
  ]);
  useEffect(() => {
    // Wait until category attributes for the active category resolve; otherwise an
    // initial empty categoryAttributes array wipes loaded variants during edit.
    if (!attributesReady) return;
    if (isFashionVariantCategory) return; // fashion uses colorGroups instead
    generateVariants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variantAttributeValues, categoryAttributes, isFashionVariantCategory, attributesReady]);

  const handleCategorySelect = (val) => {
    setForm(prev => ({
      ...prev,
      category_id: val,
      subcategory_id: '',
      custom_category: val === 'other' ? prev.custom_category : '',
      custom_subcategory: val === 'other' ? prev.custom_subcategory : '',
      custom_product_type: val === 'other' ? prev.custom_product_type : '',
    }));
    variantInputTouchedRef.current = false;
    setCategoryAttributes([]);
    setAttributeValues({});
    setVariantAttributeValues({});
    setVariants([]);
    setColorGroups([]);
    setProductTypeId('');
  };

  const handleChange = (key) => (e) => {
    let value = e.target.value;
   if (key === 'name') {
      setNameError('');
    }
    clearFieldError(key);
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleAttributeChange = (attributeId) => (e) => {
    setAttributeValues(prev => ({ ...prev, [String(attributeId)]: e.target.value }));
  };

  const updateVariantAttributeMap = (prev, attributeName, values) => {
    const next = {};
    Object.keys(prev || {}).forEach((k) => {
      if (!variantAttrKeysEquivalent(k, attributeName)) {
        next[k] = prev[k];
      }
    });
    next[attributeName] = values;
    return next;
  };

  const handleVariantAttributeChange = (attributeId, attributeName) => (e) => {
    const value = e.target.value;
    variantInputTouchedRef.current = true;
    const nextValues = typeof value === 'string' ? value.split(',') : value;
    setVariantAttributeValues(prev => updateVariantAttributeMap(prev, attributeName, nextValues));
  };

  const handleCustomSpecChange = (index, field) => (e) => {
    const value = e.target.value;
    setCustomSpecs(prev => prev.map((spec, i) => (i === index ? { ...spec, [field]: value } : spec)));
  };

  const generateVariants = () => {
    const variantAttrs = categoryAttributes.filter(a => a.is_variant);
    if (!variantAttrs.length) {
      if (variantInputTouchedRef.current || !isEdit) {
        setVariants(prevVariants => (prevVariants.length > 0 ? [] : prevVariants));
      }
      return;
    }
    const optionsArray = variantAttrs.map(attr => {
      const values = findVariantValuesByAttrName(variantAttributeValues, attr.name);
      return Array.isArray(values) && values.length > 0 ? values.map(v => ({ [attr.name]: v })) : [];
    }).filter(arr => arr.length > 0);
    if (!optionsArray.length) {
      if (variantInputTouchedRef.current || !isEdit) {
        setVariants(prevVariants => (prevVariants.length > 0 ? [] : prevVariants));
      }
      return;
    }
    const combinations = optionsArray.reduce((a, b) =>
      a.reduce((r, v) => r.concat(b.map(w => ({ ...v, ...w }))), [])
    );
    setVariants(prevVariants =>
      combinations.map(combo => {
        const existing = prevVariants.find(v => variantAttributesMatch(v.variant_attributes, combo));
        return existing || { sku: '', price: form.price || '', stock_quantity: 0, variant_attributes: combo };
      })
    );
  };

  const updateVariant = (index, field, value) => {
    setVariants(prev => prev.map((v, i) => i === index ? { ...v, [field]: value } : v));
  };

  const addColorGroup = () => setColorGroups(prev => [...prev, createColorGroup('', { price: form.price, compare_price: form.compare_price })]);
  const removeColorGroup = (groupIndex) => setColorGroups(prev => prev.filter((_, i) => i !== groupIndex));

  const updateColorGroup = (groupIndex, field, value) => {
    if (field === 'color') {
      const previousColor = colorGroups[groupIndex]?.color;
      if (previousColor && previousColor !== value && colorFiles[previousColor]?.length) {
        setColorFiles(prev => {
          const next = { ...prev };
          next[value] = [...(next[value] || []), ...(next[previousColor] || [])];
          delete next[previousColor];
          return next;
        });
      }
    }
    setColorGroups(prev => prev.map((group, index) => {
      if (index !== groupIndex) return group;
      return { ...group, [field]: value };
    }));
  };

  const addSizeToColorGroup = (groupIndex) => {
    setColorGroups(prev => prev.map((group, index) => {
      if (index !== groupIndex) return group;
      return {
        ...group,
        sizes: [...group.sizes, emptySizeVariant({ price: form.price, compare_price: form.compare_price })],
      };
    }));
  };

  const updateColorGroupSize = (groupIndex, sizeIndex, field, value) => {
    setColorGroups(prev => prev.map((group, index) => {
      if (index !== groupIndex) return group;
      return {
        ...group,
        sizes: group.sizes.map((size, rowIndex) => rowIndex === sizeIndex ? { ...size, [field]: value } : size),
      };
    }));
  };

  const removeColorGroupSize = (groupIndex, sizeIndex) => {
    setColorGroups(prev => prev.map((group, index) => {
      if (index !== groupIndex) return group;
      return { ...group, sizes: group.sizes.filter((_, rowIndex) => rowIndex !== sizeIndex) };
    }));
  };

  const buildFashionVariants = () => {
    if (!isFashionVariantCategory) return variants;
    return colorGroups.flatMap(group => {
      const color = String(group.color || '').trim();
      if (!color) return [];
      return group.sizes.map(sizeRow => {
        const size = String(sizeRow.size || '').trim();
        if (!size) return null;
        return {
          sku: String(sizeRow.sku || '').trim(),
          price: parseFloat(sizeRow.price) || 0,
          compare_price: sizeRow.compare_price ? parseFloat(sizeRow.compare_price) : null,
          stock_quantity: parseInt(sizeRow.stock_quantity) || 0,
          image_url: sizeRow.image_url || null,
          variant_attributes: {
            [colorAttribute.name]: color,
            [sizeAttribute.name]: size,
          },
        };
      }).filter(Boolean);
    });
  };

  const buildSpecifications = () => {
    const structured = categoryAttributes.map((attribute, index) => {
      const isVolOrWt = isVolumeAttribute(attribute.name) || isWeightAttribute(attribute.name);
      // Volume/weight store combined value like "500 ml" or "250 g" directly
      // Size/shoe-size use the old "value × qty" pattern
      const qtyKey = `__qty__${attribute.id}`;
      const qtyValue = attributeValues[qtyKey];
      const baseValue = attributeValues[String(attribute.id)] || '';
      const isQtyLinked = ['size', 'shoe size'].includes(attribute.name.toLowerCase());
      const finalValue = (!isVolOrWt && isQtyLinked && qtyValue && baseValue)
        ? `${baseValue} × ${qtyValue}`
        : baseValue;

      return {
        attribute_id: attribute.id,
        name: attribute.name,
        value: finalValue,
        input_type: attribute.input_type,
        unit: attribute.unit || null,
        is_custom: false,
        sort_order: attribute.sort_order ?? index,
      };
    });

    const custom = customSpecs
      .map((spec, index) => ({
        name: String(spec.name || '').trim(),
        value: String(spec.value || '').trim(),
        is_custom: true,
        sort_order: categoryAttributes.length + index,
      }))
      .filter(spec => spec.name && spec.value);

    return [...structured, ...custom].filter(spec => String(spec.value || '').trim());
  };

  const renderAttributeField = (attribute) => {
    const label = `${attribute.name}${attribute.unit ? ` (${attribute.unit})` : ''}`;
    const options = attribute.options || [];

    // ── Variant attributes (multi-select / free text) ──────────────────────
    if (attribute.is_variant) {
      const value = findVariantValuesByAttrName(variantAttributeValues, attribute.name);

      // Admin configured options
      if (options.length > 0) {
        return (
          <FormControl
            fullWidth
            required={attribute.is_required}
            sx={formFocusStyles}
          >
            <InputLabel>
              {label} (Variant)
            </InputLabel>

            <Select
              multiple
              value={Array.isArray(value) ? value : []}
              onChange={handleVariantAttributeChange(
                attribute.id,
                attribute.name
              )}
              label={`${label} (Variant)`}
              MenuProps={menuPropsDownward}
              renderValue={(selected) => (
                <Box
                  sx={{
                    display: 'flex',
                    gap: 0.5,
                    flexWrap: 'wrap',
                  }}
                >
                  {selected.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      size="small"
                    />
                  ))}
                </Box>
              )}
            >
              {options.map((option, index) => {
                const optionValue =
                  typeof option === 'object'
                    ? option.value ?? option.label ?? ''
                    : option;

                const selected =
                  Array.isArray(value) &&
                  value.includes(optionValue);

                return (
                  <MenuItem
                    key={`${optionValue}-${index}`}
                    value={optionValue}
                  >
                    <Checkbox checked={selected} />

                    <ListItemText
                      primary={optionValue}
                    />
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>
        );
      }

      return (
        <TextField
          label={`${label} (Variant)`}
          value={
            Array.isArray(value)
              ? value.join(', ')
              : value
          }
          onChange={(e) => {
            variantInputTouchedRef.current = true;
            const values = e.target.value
              .split(',')
              .map(item => item.trim())
              .filter(Boolean);

            setVariantAttributeValues(prev => updateVariantAttributeMap(prev, attribute.name, values));
          }}
          fullWidth
          helperText="Enter multiple values separated by commas."
          required={attribute.is_required}
          sx={formFocusStyles}
        />
      );

      return (
        <FormControl fullWidth>
          <InputLabel>{label} (Variant)</InputLabel>
          <Select
            multiple value={value}
            onChange={handleVariantAttributeChange(attribute.id, attribute.name)}
            renderValue={selected => selected.join(', ')}
            label={`${label} (Variant)`}
            MenuProps={menuPropsDownward}
          >
            {options.map(option => (
              <MenuItem key={option.id} value={option.value}>
                <Checkbox checked={value.indexOf(option.value) > -1} />
                <ListItemText primary={option.value} />
              </MenuItem>
            ))}
          </Select>
          {isWeightAttribute(attribute.name) || isVolumeAttribute(attribute.name) ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Product's net weight/volume (e.g. 250g, 100ml) — not the same as shipping package weight below.
            </Typography>
          ) : null}
        </FormControl>
      );
    }

    // ── Admin configured dropdown ─────────────────────────────
    if (
      attribute.input_type === 'select' &&
      Array.isArray(attribute.options) &&
      attribute.options.length > 0
    ) {
      const selectOptions = attribute.options.map(option =>
        typeof option === 'string' ? option : option.value
      );

      const currentValue = attributeValues[String(attribute.id)] || '';

      return (
        <FormControl
          fullWidth
          required={attribute.is_required}
          sx={formFocusStyles}
        >
          <InputLabel>
            {attribute.name}
            {attribute.is_required ? ' *' : ''}
          </InputLabel>

          <Select
            value={currentValue}
            label={`${attribute.name}${attribute.is_required ? ' *' : ''}`}
            onChange={(e) => {
              setAttributeValues(prev => ({
                ...prev,
                [String(attribute.id)]: e.target.value,
              }));
            }}
            MenuProps={menuPropsDownward}
          >
            <MenuItem value="">
              Select {attribute.name}
            </MenuItem>

            {selectOptions.map((optionValue, index) => (
              <MenuItem
                key={`${optionValue}-${index}`}
                value={optionValue}
              >
                {optionValue}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      );
    }

    // ── Weight: quantity input + g/kg unit dropdown ──────────────────────────
    if (isWeightAttribute(attribute.name)) {
      const qtyKey = `__qty__${attribute.id}`;
      const unitKey = `__unit__${attribute.id}`;
      const qtyValue = attributeValues[qtyKey] || '';
      const unitValue = attributeValues[unitKey] || 'g';

      const syncValue = (qty, unit) => {
        const combined = qty ? `${qty} ${unit}` : '';
        setAttributeValues(prev => ({
          ...prev,
          [String(attribute.id)]: combined,
          [qtyKey]: qty,
          [unitKey]: unit,
        }));
      };

      return (
        <Box>
          <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
            {attribute.name}{attribute.is_required ? ' *' : ''}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              placeholder="e.g. 250"
              type="number"
              value={qtyValue}
              onChange={(e) => syncValue(e.target.value, unitValue)}
              inputProps={{ min: 0, step: 0.1 }}
              sx={{ flex: 1 }}
              required={attribute.is_required}
              size="medium"
            />
            <FormControl sx={{ minWidth: 90 }}>
              <Select
                value={unitValue}
                onChange={(e) => syncValue(qtyValue, e.target.value)}
                size="medium"
                MenuProps={menuPropsDownward}
              >
                {WEIGHT_UNITS.map(u => (
                  <MenuItem key={u} value={u}>{u}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          <Typography variant="caption" color="text.secondary">
            Enter quantity and select unit (g or kg)
          </Typography>
        </Box>
      );
    }

    // ── Standard select ──────────────────────────────────────────────────────
    const value = attributeValues[String(attribute.id)] || '';
    const qtyKey = `__qty__${attribute.id}`;
    const qtyValue = attributeValues[qtyKey] || '';
    const isQuantityLinked = ['size', 'shoe size'].includes(attribute.name.toLowerCase());

    if (attribute.input_type === 'select') {
      return (
        <Box>
          <FormControl fullWidth required={attribute.is_required}>
            <InputLabel>{label}</InputLabel>
            <Select value={value} label={label} onChange={handleAttributeChange(attribute.id)} MenuProps={menuPropsDownward}>
              <MenuItem value="">Select {attribute.name}</MenuItem>
              {options.map(option => (
                <MenuItem key={option.id} value={option.value}>{option.value}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {isQuantityLinked && value && (
            <TextField
              label={`Quantity for ${value}`}
              type="number"
              value={qtyValue}
              onChange={(e) =>
                setAttributeValues(prev => ({ ...prev, [qtyKey]: e.target.value }))
              }
              fullWidth
              placeholder="e.g. 2"
              inputProps={{ min: 1 }}
              sx={{ mt: 1 }}
              helperText={`How many units of ${value}?`}
            />
          )}
        </Box>
      );
    }

    if (attribute.input_type === 'radio') {
      return (
        <Box>
          <FormControl required={attribute.is_required}>
            <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>{label}</Typography>
            <RadioGroup row value={value} onChange={handleAttributeChange(attribute.id)}>
              {options.map(option => (
                <FormControlLabel
                  key={option.id}
                  value={option.value}
                  control={<Radio size="small" />}
                  label={option.value}
                />
              ))}
            </RadioGroup>
          </FormControl>
        </Box>
      );
    }

    return (
      <TextField
        label={label}
        type={attribute.input_type === 'number' ? 'number' : 'text'}
        value={value}
        onChange={handleAttributeChange(attribute.id)}
        fullWidth
        required={attribute.is_required}
      />
    );
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setImageErrs([]); // Reset errors
    const generalExisting = images.filter(img => !img.color).length;
    const totalGeneralImages = generalExisting + newFiles.length;
    const availableSlots = Math.max(0, MAX_PRODUCT_IMAGES - totalGeneralImages);

    if (availableSlots <= 0) {
      setImageErrs([`You can upload up to ${MAX_PRODUCT_IMAGES} images only.`]);
      e.target.value = '';
      return;
    }

    const filesToProcess = files.slice(0, availableSlots);
    const validFiles = [];
    const newErrors = [];

    if (files.length > availableSlots) {
      newErrors.push(`Only ${availableSlots} slots remaining. Excess files ignored.`);
    }

    for (const file of filesToProcess) {
      try {
        const validFile = await validateImage(file, 'product');
        validFiles.push(validFile);
      } catch (errorMessage) {
        newErrors.push(`${file.name}: ${errorMessage}`);
      }
    }

    if (newErrors.length > 0) setImageErrs(newErrors);

    if (validFiles.length > 0) {
      setNewFiles((prev) => [...prev, ...validFiles]);
    }

    e.target.value = '';
  };

  const removeNewFile = (index) => setNewFiles(prev => prev.filter((_, i) => i !== index));

  const handleColorFileChange = (color) => async (e) => {
    const files = Array.from(e.target.files || []);
    const normalizedColor = String(color || '').trim().toLowerCase();

    if (!normalizedColor) {
      dispatch(showToast({ message: 'Enter a color name before uploading color images.', severity: 'warning' }));
      e.target.value = '';
      return;
    }

    const existingColorImages = images.filter(img => img.color && String(img.color).trim().toLowerCase() === normalizedColor);
    const pendingColorFiles = colorFiles[color] || [];
    const totalForThisColor = existingColorImages.length + pendingColorFiles.length;
    const availableSlots = Math.max(0, MAX_PRODUCT_IMAGES - totalForThisColor);

    if (availableSlots <= 0) {
      dispatch(showToast({ message: `You can upload up to ${MAX_PRODUCT_IMAGES} images for '${color}'.`, severity: 'error' }));
      e.target.value = '';
      return;
    }

    const filesToProcess = files.slice(0, availableSlots);
    const validFiles = [];

    if (files.length > availableSlots) {
      dispatch(showToast({ message: `Only ${MAX_PRODUCT_IMAGES} images allowed per color group. Excess files were ignored.`, severity: 'warning' }));
    }

    for (const file of filesToProcess) {
      try {
        const validFile = await validateImage(file, 'product');
        validFiles.push(validFile);
      } catch (errorMessage) {
        dispatch(showToast({ message: `${file.name}: ${errorMessage}`, severity: 'error' }));
      }
    }

    if (validFiles.length > 0) {
      setColorFiles((prev) => ({
        ...prev,
        [color]: [...(prev[color] || []), ...validFiles]
      }));
    }

    e.target.value = '';
  };

  const removeColorFile = (color, index) => {
    setColorFiles(prev => ({ ...prev, [color]: prev[color].filter((_, i) => i !== index) }));
  };

  const handleDeleteImage = async (imageId) => {
    try {
      await sellerService.removeImage(id, imageId);
      setImages(prev => prev.filter(img => img.id !== imageId));
    } catch (err) {
      dispatch(showToast({ message: getErrorMessage(err), severity: 'error' }));
    }
  };

   const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setFieldErrors({});
    const flattenedFashionVariants = buildFashionVariants();
    const submittedVariants = isFashionVariantCategory
      ? (colorGroups.length > 0 ? flattenedFashionVariants : [])
      : (variants.length > 0 ? variants : []);
    const totalColorFiles = Object.values(colorFiles).reduce((sum, f) => sum + f.length, 0);

    // Generic (non-fashion) variants can carry their own image_url, uploaded
    // directly via VariantImageUpload — count those too.
    const variantImagesCount = !isFashionVariantCategory
      ? variants.filter(v => v.image_url).length
      : 0;

    const totalImagesCount = images.length + newFiles.length + totalColorFiles + variantImagesCount;
    if (totalImagesCount === 0) {
      failValidation('images', 'Product Images: please upload at least one product image.');
      return;
    }

    if (mrpWarning) { failValidation('compare_price', `MRP / Compare Price (₹): ${mrpWarning}`); return; }

    // Variant rows follow the same MRP rule as the main pricing section.
    if (isFashionVariantCategory) {
      for (const group of colorGroups) {
        for (const sizeRow of group.sizes) {
          const rowError = getVariantMrpError(sizeRow.price, sizeRow.compare_price);
          if (rowError) {
            const rowLabel = [group.color, sizeRow.size].filter(Boolean).join(' / ') || 'variant';
            failValidation('colorGroups', `Fashion Variants → ${rowLabel}: ${rowError}`);
            return;
          }
        }
      }
    } else {
      for (const variant of variants) {
        const rowError = getVariantMrpError(variant.price, variant.compare_price);
        if (rowError) {
          const rowLabel = Object.values(variant.variant_attributes || {}).join(' / ') || 'variant';
          failValidation('variants', `Variants → ${rowLabel}: ${rowError}`);
          return;
        }
      }
    }
    if (!form.name || !form.name.trim()) { failValidation('name', 'Product Name is required.'); return; }
    if (!form.category_id) { failValidation('category_id', 'Category is required — please select a Category.'); return; }
    if (form.category_id === 'other') {
      if (!form.custom_category?.trim()) {
        failValidation('custom_category', '"Specify Category Name" is required.');
        return;
      }

      if (!form.custom_subcategory?.trim()) {
        failValidation('custom_subcategory', '"Specify Subcategory" is required.');
        return;
      }

      if (!form.custom_product_type?.trim()) {
        failValidation('custom_product_type', '"Specify Product Type" is required.');
        return;
      }
    }

    if (form.category_id && form.category_id !== 'other') {
  const hasSubcategories = categories.filter(c => c.parent_id === Number(form.category_id)).length > 0;
  if (hasSubcategories && !form.subcategory_id) {
    failValidation('subcategory_id', 'Subcategory is required — please select a Subcategory.');
    return;
  }
  if (form.subcategory_id) {
    const hasProductTypes = categories.filter(c => c.parent_id === Number(form.subcategory_id)).length > 0;
    if (hasProductTypes && !productTypeId) {
      failValidation('product_type_id', 'Product Type is required — please select a Product Type.');
      return;
    }
  }

  if (subIsOthers && !form.custom_subcategory?.trim()) {
    failValidation('custom_subcategory', '"Specify Subcategory" is required.');
    return;
  }
  if ((subIsOthers || typeIsOthers) && !form.custom_product_type?.trim()) {
    failValidation('custom_product_type', '"Specify Product Type" is required.');
    return;
  }
}
    if (!form.price || parseFloat(form.price) <= 0) { failValidation('price', 'Selling Price (₹) must be greater than 0.'); return; }
    if (!submittedVariants.length && (!form.stock_quantity || parseInt(form.stock_quantity) < 0)) { failValidation('stock_quantity', 'Stock Quantity is required and cannot be negative.'); return; }

    // Check general images limit for non-fashion products
    const generalImagesCount = images.filter(img => !img.color).length + newFiles.length;
    if (!isFashionVariantCategory && generalImagesCount > MAX_PRODUCT_IMAGES) {
      failValidation('images', `Product Images: you can upload up to ${MAX_PRODUCT_IMAGES} general product images only.`);
      return;
    }

    // Check color images limit per color group for fashion products
    if (isFashionVariantCategory) {
      for (const group of colorGroups) {
        if (!group.color || !group.color.trim()) continue;
        const colorName = group.color.trim().toLowerCase();
        const existingColorCount = images.filter(img => img.color && String(img.color).trim().toLowerCase() === colorName).length;
        const pendingColorCount = (colorFiles[group.color] || []).length;
        if ((existingColorCount + pendingColorCount) > MAX_PRODUCT_IMAGES) {
          failValidation('colorGroups', `Fashion Variants → color '${group.color}': you can upload up to ${MAX_PRODUCT_IMAGES} images only.`);
          return;
        }
      }
    }
    if (isFashionVariantCategory && colorGroups.length === 0) {
      failValidation('colorGroups', 'Fashion Variants (Color & Size): add at least one color group.');
      return;
    }
    if (isFashionVariantCategory && colorGroups.length > 0 && !flattenedFashionVariants.length) {
      failValidation('colorGroups', 'Fashion Variants (Color & Size): add at least one size row under a color group.');
      return;
    }
    if (isFashionVariantCategory && colorGroups.some((group) => !String(group.color || '').trim())) {
      failValidation('colorGroups', 'Fashion Variants (Color & Size): Color is required in every color block.');
      return;
    }
    if (!form.hsn_code?.trim()) { failValidation('hsn_code', 'HSN Code is required.'); return; }
    if (!isEnrollmentSeller && (form.gst_rate === '' || form.gst_rate === null || form.gst_rate === undefined)) { failValidation('gst_rate', 'GST Rate (%) is required — please select a GST Rate.'); return; }
    if (!form.weight || parseFloat(form.weight) <= 0) { failValidation('weight', 'Shipment Weight (kg) must be greater than 0.'); return; }
    if (!form.length || parseFloat(form.length) <= 0) { failValidation('length', 'Shipment Length (L, in cm) must be greater than 0.'); return; }
    if (!form.breadth || parseFloat(form.breadth) <= 0) { failValidation('breadth', 'Shipment Breadth (B, in cm) must be greater than 0.'); return; }
    if (!form.height || parseFloat(form.height) <= 0) { failValidation('height', 'Shipment Height (H, in cm) must be greater than 0.'); return; }
    for (const dimKey of ['product_weight', 'product_length', 'product_breadth', 'product_height']) {
      const dimVal = form[dimKey];
      if (dimVal !== '' && dimVal !== null && dimVal !== undefined && parseFloat(dimVal) <= 0) {
        failValidation(dimKey, `${PRODUCT_DIM_LABELS[dimKey]} must be greater than 0 when provided.`);
        return;
      }
    }
    if (shippingPreference === 'self') {
      if (form.delivery_type === 'fixed' && (!form.delivery_charge || parseFloat(form.delivery_charge) <= 0)) {
        failValidation('delivery_charge', 'Delivery Charge (₹) must be greater than 0 for fixed delivery.');
        return;
      }
      if (form.delivery_type === 'conditional' && (!form.delivery_charge || parseFloat(form.delivery_charge) <= 0 || !form.free_delivery_min_order || parseFloat(form.free_delivery_min_order) <= 0)) {
        const chargeMissing = !form.delivery_charge || parseFloat(form.delivery_charge) <= 0;
        failValidation(
          chargeMissing ? 'delivery_charge' : 'free_delivery_min_order',
          chargeMissing
            ? 'Delivery Charge (₹) must be greater than 0.'
            : 'Free Delivery Above (₹) must be greater than 0.'
        );
        return;
      }
    }

    setSaving(true);
    setError('');

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: parseFloat(form.price),
        compare_price: form.compare_price ? parseFloat(form.compare_price) : null,
        stock_quantity: parseInt(form.stock_quantity),
        sku: form.sku.trim() || null,
        condition: form.condition,
        category_id: form.category_id === 'other' ? 'other' : parseInt(form.category_id),
        subcategory_id: form.subcategory_id ? parseInt(form.subcategory_id) : null,
        product_type_id: productTypeId ? parseInt(productTypeId) : null,
        weight: form.weight ? parseFloat(form.weight) : null,
        length: form.length ? parseFloat(form.length) : null,
        breadth: form.breadth ? parseFloat(form.breadth) : null,
        height: form.height ? parseFloat(form.height) : null,
        product_weight: form.product_weight ? parseFloat(form.product_weight) : null,
        product_length: form.product_length ? parseFloat(form.product_length) : null,
        product_breadth: form.product_breadth ? parseFloat(form.product_breadth) : null,
        product_height: form.product_height ? parseFloat(form.product_height) : null,
        delivery_type: shippingPreference === 'platform' ? 'free' : form.delivery_type,
        delivery_charge: shippingPreference === 'platform' ? 0 : (form.delivery_type === 'free' ? 0 : parseFloat(form.delivery_charge || 0)),
        free_delivery_min_order: shippingPreference === 'platform' ? null : (form.delivery_type === 'conditional' ? parseFloat(form.free_delivery_min_order || 0) : null),
        express_delivery_charge: shippingPreference === 'platform' ? null : (form.express_delivery_charge ? parseFloat(form.express_delivery_charge) : null),
        shipping_rules: shippingPreference === 'platform' ? [] : buildShippingRulesPayload(shippingRules),
        specifications: buildSpecifications(),
        hsn_code: form.hsn_code?.trim() || null,
        gst_rate: isEnrollmentSeller ? 0 : ((form.gst_rate === '' || form.gst_rate === null || form.gst_rate === undefined) ? null : form.gst_rate),
        custom_category: form.custom_category?.trim() || null,
        custom_subcategory: form.custom_subcategory?.trim() || null,
        custom_product_type: form.custom_product_type?.trim() || null,
        warranty_type: (form.warranty_type && form.warranty_type !== 'none') ? form.warranty_type : null,
        warranty_duration: (form.warranty_type && form.warranty_type !== 'none' && form.warranty_duration) ? parseInt(form.warranty_duration) : null,
        warranty_duration_unit: (form.warranty_type && form.warranty_type !== 'none') ? form.warranty_duration_unit : null,
        warranty_description: form.warranty_description?.trim() || null,
        variants: submittedVariants.length > 0 ? submittedVariants.map(v => ({
          ...v,
          price: parseFloat(v.price) || 0,
          compare_price: v.compare_price ? parseFloat(v.compare_price) : null,
          stock_quantity: parseInt(v.stock_quantity) || 0,
          custom_category: form.custom_category?.trim() || null,
          hsn_code: form.hsn_code?.trim() || null,
          gst_rate: isEnrollmentSeller ? 0 : ((form.gst_rate === '' || form.gst_rate === null || form.gst_rate === undefined) ? null : form.gst_rate),
        })) : [],
      };

      let productId = id;

      if (isEdit) {
        await sellerService.updateProduct(id, payload);
      } else {
        const { data } = await sellerService.createProduct(payload);
        productId = data.data.id;
      }

      const uploadPromises = [];

      if (newFiles.length > 0) {
        const fd = new FormData();
        newFiles.forEach(f => fd.append('images', f));
        uploadPromises.push(sellerService.addImages(productId, fd));
      }

      for (const [color, files] of Object.entries(colorFiles)) {
        if (files.length > 0) {
          const fd = new FormData();
          files.forEach(f => fd.append('images', f));
          fd.append('color', color);
          uploadPromises.push(sellerService.addImages(productId, fd));
        }
      }

      if (uploadPromises.length > 0) {
        await Promise.all(uploadPromises);
      }

      dispatch(showToast({ message: isEdit ? 'Product updated!' : 'Product created!', severity: 'success' }));
      navigate('/products');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // ── Early return AFTER all hooks ──
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
        <CircularProgress />
      </Box>
    );
  }

  const deliverySummary = getDeliverySummary(form);

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <IconButton onClick={() => navigate('/products')}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" fontWeight={700}>
          {isEdit ? 'Edit Product' : 'Add New Product'}
        </Typography>
      </Box>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          onClose={() => { setError(''); setFieldErrors({}); }}
          action={
            Object.keys(fieldErrors).length > 0 ? (
              <Button color="inherit" size="small" onClick={() => focusField(Object.keys(fieldErrors)[0])}>
                Go to field
              </Button>
            ) : undefined
          }
        >
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit} sx={formFocusStyles}>
        <Grid container spacing={3}>
          {/* Left - main fields inside a custom static scroll wrapper */}
          <Grid item xs={12} md={8}>
            <Box
              sx={{
                pr: { md: 1.5 },
                pb: 2,
              }}
            >
              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700} gutterBottom>Basic Information</Typography>
                  <Divider sx={{ mb: 2 }} />

                  <TextField
                    label="Product Name"
                    value={form.name}
                    onChange={handleChange('name')}
                    fullWidth required
                    placeholder="e.g. Running Shoes"
                    inputRef={registerField('name')}
                    error={!!nameError || !!fieldErrors.name}
                    helperText={nameError || fieldErrors.name}
                    FormHelperTextProps={{
                      sx: {
                        color: (nameError || fieldErrors.name) ? 'error.main' : 'text.secondary',
                        fontWeight: (nameError || fieldErrors.name) ? 600 : 400,
                      }
                    }}
                    sx={{ mb: 2 }}
                  />

                  <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75, gap: 1 }}>
                      <Typography variant="body2" color="text.secondary">
                        Tip: press Enter for a new line and start points with <strong>*</strong> or <strong>-</strong> — buyers see them line by line.
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<OpenInFullIcon fontSize="small" />}
                        onClick={() => { setDescDraft(form.description || ''); setDescDialogOpen(true); }}
                        sx={{ ...secondaryButtonStyle, flexShrink: 0 }}
                      >
                        Expand Editor
                      </Button>
                    </Box>
                    <TextField
                      label="Description"
                      value={form.description}
                      onChange={handleChange('description')}
                      fullWidth
                      multiline
                      minRows={6}
                      maxRows={16}
                      placeholder={'Describe your product...\n\n* Key point one\n* Key point two'}
                    />
                  </Box>

                  <Grid container spacing={2}>
                    {/* ── GST & HSN Fields ── */}
                    <Grid item xs={12} sm={isEnrollmentSeller ? 12 : 6}>
                      <TextField
                        label="HSN Code"
                        value={form.hsn_code}
                        onChange={handleChange('hsn_code')}
                        fullWidth required
                        placeholder="e.g. 6404"
                        inputRef={registerField('hsn_code')}
                        error={!!fieldErrors.hsn_code}
                        helperText={fieldErrors.hsn_code || ''}
                      />
                    </Grid>

                    {!isEnrollmentSeller && isGstProfileResolved && (
                      <Grid item xs={12} sm={6}>
                        <FormControl fullWidth required ref={registerField('gst_rate')} error={!!fieldErrors.gst_rate}>
                          <InputLabel>GST Rate (%)</InputLabel>
                          <Select
                            value={form.gst_rate}
                            label="GST Rate (%)"
                            onChange={handleChange('gst_rate')}
                            MenuProps={menuPropsDownward}
                          >
                            <MenuItem value="">Select GST Rate</MenuItem>
                            <MenuItem value={0}>0%</MenuItem>
                            <MenuItem value={3}>3%</MenuItem>
                            <MenuItem value={5}>5%</MenuItem>
                            <MenuItem value={12}>12%</MenuItem>
                            <MenuItem value={18}>18%</MenuItem>
                            <MenuItem value={28}>28%</MenuItem>
                          </Select>
                          {fieldErrors.gst_rate && <FormHelperText>{fieldErrors.gst_rate}</FormHelperText>}
                        </FormControl>
                      </Grid>
                    )}

                    {/* ── Selling Price + commission hint ── */}
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Selling Price (₹)"
                        type="number"
                        value={form.price}
                        onChange={handleChange('price')}
                        fullWidth required
                        placeholder="0.00"
                        inputRef={registerField('price')}
                        error={!!fieldErrors.price}
                        helperText={fieldErrors.price || (hasVariants ? "💡 Pre-fills default price for variant rows below. You can also change individual variant prices in the table." : undefined)}
                        FormHelperTextProps={{ sx: { color: fieldErrors.price ? 'error.main' : (hasVariants ? '#0b8457' : 'text.secondary'), fontWeight: (fieldErrors.price || hasVariants) ? 600 : 400 } }}
                        inputProps={{ min: 0, step: 0.01 }}
                      />
                      <CommissionBadge price={form.price} />
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="MRP / Compare Price (₹)"
                        type="number"
                        value={form.compare_price}
                        onChange={handleChange('compare_price')}
                        fullWidth
                        placeholder="0.00"
                        inputRef={registerField('compare_price')}
                        helperText={mrpWarning || fieldErrors.compare_price || "Original price (shown as strikethrough)"}
                        FormHelperTextProps={{ sx: { color: mrpWarning ? '#e65100' : (fieldErrors.compare_price ? 'error.main' : 'text.secondary'), fontWeight: (mrpWarning || fieldErrors.compare_price) ? 600 : 400 } }}
                        inputProps={{ min: 0, step: 0.01 }}
                        error={!!mrpWarning || !!fieldErrors.compare_price}
                      />
                    </Grid>
                    {form.price && Number(form.price) > 0 && (
                      <Grid item xs={12}>
                        <SettlementBreakdown
                          orderAmount={Number(form.price)}
                          commission={commission ?? 0}
                          productGstRate={isEnrollmentSeller ? 0 : (Number(form.gst_rate) || 0)}
                          isEnrollmentSeller={isEnrollmentSeller}
                        />
                      </Grid>
                    )}

                    <Grid item xs={12} sm={6}>
                      <TextField
                        label={hasVariants ? "Stock Quantity (Variants Active)" : "Stock Quantity"}
                        type="number"
                        value={hasVariants ? '' : form.stock_quantity}
                        onChange={handleChange('stock_quantity')}
                        fullWidth
                        required={!hasVariants}
                        disabled={hasVariants}
                        placeholder={hasVariants ? "Managed per variant" : "0"}
                        inputRef={registerField('stock_quantity')}
                        error={!!fieldErrors.stock_quantity}
                        helperText={fieldErrors.stock_quantity || (hasVariants ? "📦 Stock is managed per variant in the section below." : "Base product inventory count")}
                        FormHelperTextProps={{ sx: { color: fieldErrors.stock_quantity ? 'error.main' : (hasVariants ? 'warning.main' : 'text.secondary'), fontWeight: (fieldErrors.stock_quantity || hasVariants) ? 600 : 400 } }}
                        inputProps={{ min: 0 }}
                      />
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="SKU"
                        value={form.sku}
                        onChange={handleChange('sku')}
                        fullWidth
                        placeholder="e.g. SHOE-BLU-42"
                        helperText="Optional - leave blank to skip"
                      />
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Product Condition</InputLabel>
                        <Select
                          value={form.condition}
                          label="Product Condition"
                          onChange={handleChange('condition')}
                          MenuProps={menuPropsDownward}
                        >
                          <MenuItem value="new">New</MenuItem>
                          <MenuItem value="used">Used</MenuItem>
                          <MenuItem value="refurbished">Refurbished</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
{/* ── Category Selection ── */}
<Grid item xs={12} sm={6}>
<Autocomplete
  ref={registerField('category_id')}
  fullWidth
  openOnFocus
  autoHighlight
  options={categoryOptions}
  getOptionLabel={(opt) => opt?.name || ''}
  isOptionEqualToValue={(opt, val) => String(opt.id) === String(val.id)}
  value={categoryOptions.find(o => String(o.id) === String(form.category_id)) || null}
  onChange={(_, newVal) => handleCategorySelect(newVal ? newVal.id : '')}
  noOptionsText="No categories found"
  ListboxProps={{ style: { maxHeight: 300 } }}
  renderInput={(params) => (
    <TextField
      {...params}
      label="Category (type to search)"
      required
      placeholder="Search category..."
      error={!!fieldErrors.category_id}
      helperText={fieldErrors.category_id || ''}
      InputProps={{
        ...params.InputProps,
        startAdornment: (
          <>
            <SearchIcon sx={{ color: 'text.secondary', mr: 0.5 }} fontSize="small" />
            {params.InputProps.startAdornment}
          </>
        ),
      }}
    />
  )}
/>
</Grid>

                    {form.category_id === 'other' && (
                      <>
                        {/* Custom Category */}
                        <Grid item xs={12} sm={4}>
                          <TextField
                            label="Specify Category Name"
                            value={form.custom_category}
                            onChange={handleChange('custom_category')}
                            fullWidth
                            required
                            placeholder="e.g. Handmade Crafts"
                            inputRef={registerField('custom_category')}
                            error={!!fieldErrors.custom_category}
                            helperText={fieldErrors.custom_category || ''}
                          />
                        </Grid>

                        {/* Custom Subcategory */}
                        <Grid item xs={12} sm={4}>
                          <TextField
                            label="Specify Subcategory"
                            value={form.custom_subcategory}
                            onChange={handleChange('custom_subcategory')}
                            fullWidth
                            required
                            placeholder="e.g. Handmade Home Decor"
                            inputRef={registerField('custom_subcategory')}
                            error={!!fieldErrors.custom_subcategory}
                            helperText={fieldErrors.custom_subcategory || ''}
                          />
                        </Grid>

                        {/* Custom Product Type */}
                        <Grid item xs={12} sm={4}>
                          <TextField
                            label="Specify Product Type"
                            value={form.custom_product_type}
                            onChange={handleChange('custom_product_type')}
                            fullWidth
                            required
                            placeholder="e.g. Wall Hanging"
                            inputRef={registerField('custom_product_type')}
                            error={!!fieldErrors.custom_product_type}
                            helperText={fieldErrors.custom_product_type || ''}
                          />
                        </Grid>
                      </>
                    )}


                    {form.category_id && form.category_id !== 'other' && categories.filter(c => c.parent_id === Number(form.category_id)).length > 0 && (
                    <Grid item xs={12} sm={6}>
                     <FormControl fullWidth required ref={registerField('subcategory_id')} error={!!fieldErrors.subcategory_id}>
                      <InputLabel id="subcat-label">Subcategory </InputLabel>
                      <Select
                        labelId="subcat-label"
                        label="Subcategory "
                        value={form.subcategory_id}
                            onChange={(e) => {
                              const val = e.target.value;

                              setForm(prev => ({
                                ...prev,
                                subcategory_id: val,
                                 custom_subcategory: '',
                                 custom_product_type: '',
                              }));

                              // Clear attributes belonging to previous selection
                              variantInputTouchedRef.current = false;
                              setCategoryAttributes([]);
                              setAttributeValues({});
                              setVariantAttributeValues({});
                              setVariants([]);
                              setColorGroups([]);
                              setProductTypeId('');
                            }}
                            MenuProps={menuPropsDownward}
                          >
                            <MenuItem value="">Select Subcategory</MenuItem>
                            {categories.filter(c => c.parent_id === Number(form.category_id)).map(c => (
                              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                            ))}
                          </Select>
                          {fieldErrors.subcategory_id && <FormHelperText>{fieldErrors.subcategory_id}</FormHelperText>}
                        </FormControl>
                      </Grid>
                    )}

                    {form.subcategory_id && categories.filter(c => c.parent_id === Number(form.subcategory_id)).length > 0 && (
  <Grid item xs={12} sm={6}>
    <FormControl fullWidth required ref={registerField('product_type_id')} error={!!fieldErrors.product_type_id}>
      <InputLabel id="type-label">Product Type </InputLabel>
      <Select
        labelId="type-label"
        label="Product Type "
        value={productTypeId}
                            onChange={(e) => {
                              const val = e.target.value;

                              setProductTypeId(val);
                              setForm(prev => ({ ...prev, custom_product_type: '' }));
                              // Clear old attributes/variants
                              variantInputTouchedRef.current = false;
                              setCategoryAttributes([]);
                              setAttributeValues({});
                              setVariantAttributeValues({});
                              setVariants([]);
                              setColorGroups([]);
                            }}
                            MenuProps={menuPropsDownward}
                          >
                            <MenuItem value="">Select Product Type</MenuItem>
                            {categories.filter(c => c.parent_id === Number(form.subcategory_id)).map(c => (
                              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                            ))}
                          </Select>
                          {fieldErrors.product_type_id && <FormHelperText>{fieldErrors.product_type_id}</FormHelperText>}
                        </FormControl>
                      </Grid>
                    )}
                                        {form.category_id !== 'other' && subIsOthers && (
                      <Grid item xs={12} sm={6}>
                        <TextField
                          label="Specify Subcategory"
                          value={form.custom_subcategory}
                          onChange={handleChange('custom_subcategory')}
                          fullWidth required
                          placeholder="Enter your subcategory name"
                          inputRef={registerField('custom_subcategory')}
                          error={!!fieldErrors.custom_subcategory}
                          helperText={fieldErrors.custom_subcategory || ''}
                        />
                      </Grid>
                    )}

                    {form.category_id !== 'other' && (subIsOthers || typeIsOthers) && (
                      <Grid item xs={12} sm={6}>
                        <TextField
                          label="Specify Product Type"
                          value={form.custom_product_type}
                          onChange={handleChange('custom_product_type')}
                          fullWidth required
                          placeholder="Enter your product type name"
                          inputRef={registerField('custom_product_type')}
                          error={!!fieldErrors.custom_product_type}
                          helperText={fieldErrors.custom_product_type || ''}
                        />
                      </Grid>
                    )}
                  </Grid>
                </CardContent>
              </Card>

              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700} gutterBottom>Product Dimensions (Actual Size)</Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    The real size of the product itself — helps buyers judge fit . Separate from the shipping package weight/dimensions above.
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Product Weight (kg)"
                        type="number"
                        value={form.product_weight}
                        onChange={handleChange('product_weight')}
                        fullWidth
                        placeholder="e.g. 12.5"
                        inputRef={registerField('product_weight')}
                        error={!!fieldErrors.product_weight}
                        helperText={fieldErrors.product_weight || ''}
                        inputProps={{ min: 0, step: 0.01 }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Product Size (L x B x H in cm)
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <TextField size="small" placeholder="L" type="number" value={form.product_length} onChange={handleChange('product_length')} inputProps={{ min: 0 }} inputRef={registerField('product_length')} error={!!fieldErrors.product_length} />
                        <TextField size="small" placeholder="B" type="number" value={form.product_breadth} onChange={handleChange('product_breadth')} inputProps={{ min: 0 }} inputRef={registerField('product_breadth')} error={!!fieldErrors.product_breadth} />
                        <TextField size="small" placeholder="H" type="number" value={form.product_height} onChange={handleChange('product_height')} inputProps={{ min: 0 }} inputRef={registerField('product_height')} error={!!fieldErrors.product_height} />
                      </Box>
                      {(fieldErrors.product_length || fieldErrors.product_breadth || fieldErrors.product_height) && (
                        <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: 'error.main', fontWeight: 600 }}>
                          {fieldErrors.product_length || fieldErrors.product_breadth || fieldErrors.product_height}
                        </Typography>
                      )}
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>

              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700} gutterBottom>Shipping Weight & Dimensions</Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    The packed weight and size used to calculate courier/shipping charges — not the product's own size above.
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Weight (kg) (For Shipment after package)"
                        type="number"
                        value={form.weight}
                        onChange={handleChange('weight')}
                        fullWidth
                        required
                        placeholder="e.g. 0.5"
                        inputRef={registerField('weight')}
                        error={!!fieldErrors.weight}
                        helperText={fieldErrors.weight || ''}
                        inputProps={{ min: 0, step: 0.001 }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Dimensions (L x B x H in cm) (For Shipment after package) *
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <TextField size="small" placeholder="L" type="number" required value={form.length} onChange={handleChange('length')} inputProps={{ min: 0 }} inputRef={registerField('length')} error={!!fieldErrors.length} />
                        <TextField size="small" placeholder="B" type="number" required value={form.breadth} onChange={handleChange('breadth')} inputProps={{ min: 0 }} inputRef={registerField('breadth')} error={!!fieldErrors.breadth} />
                        <TextField size="small" placeholder="H" type="number" required value={form.height} onChange={handleChange('height')} inputProps={{ min: 0 }} inputRef={registerField('height')} error={!!fieldErrors.height} />
                      </Box>
                      {(fieldErrors.length || fieldErrors.breadth || fieldErrors.height) && (
                        <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: 'error.main', fontWeight: 600 }}>
                          {fieldErrors.length || fieldErrors.breadth || fieldErrors.height}
                        </Typography>
                      )}
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>

              {/* Dynamic Attributes & Specifications */}
              {(hasSpecifications || hasVariants || isFashionVariantCategory) && (
                <Card sx={{ mb: 3 }}>
                  <CardContent>
                    <Typography variant="h6" fontWeight={700} gutterBottom>Specifications & Attributes</Typography>
                    <Divider sx={{ mb: 2 }} />
                    <Grid container spacing={2.5}>
                      {specificationAttributes
                        .filter(
                          a =>
                            !(isFashionVariantCategory && a.is_variant) &&
                            a.name.trim().toLowerCase() !== 'fabric'
                        )
                        .map(attribute => (
                          <Grid item xs={12} sm={6} key={attribute.id}>
                            {renderAttributeField(attribute)}
                          </Grid>
                        ))}
                    </Grid>

                    {/* Fashion specific variant builder (Color / Size blocks) */}
                    {isFashionVariantCategory && (
                      <Box sx={{ mt: 3, pt: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                        <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2 }}>
                          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
                            ℹ️ Variant Pricing & Inventory Guidance
                          </Typography>
                          <Typography variant="body2" component="div">
                            • Each variant below has its own independent <strong>Price</strong> and <strong>Stock Quantity</strong>.<br/>
                            • Customer purchases and inventory tracking are managed per individual variant row.<br/>
                            • Top Selling Price pre-fills new variants automatically as a starting price.<br/>
                            • The primary image of your first variant/color block will automatically serve as the main product thumbnail across search results and catalog pages.
                          </Typography>
                        </Alert>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                          <Typography variant="subtitle2" fontWeight={700} ref={registerField('colorGroups')}>Fashion Variants (Color & Size)</Typography>
                          <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={addColorGroup} sx={secondaryButtonStyle}>
                            Add Color Group
                          </Button>
                        </Box>

                        <Stack spacing={3}>
                          {colorGroups.map((group, groupIndex) => {
                            const sizeLabel = sizeAttribute?.name || 'Size';
                            const colorOptions = colorAttribute?.options || [];
                            const sizeOptions = sizeAttribute?.options || [];
                            const existingColorImages = images.filter(
                              img => img.color && normalizeCategoryText(img.color) === normalizeCategoryText(group.color)
                            );
                            const selectedColorsInOtherGroups = colorGroups
                              .filter((g, idx) => idx !== groupIndex && g.color)
                              .map(g => g.color);
                            const availableColorOptions = colorOptions.filter(
                              opt => opt.value === group.color || !selectedColorsInOtherGroups.includes(opt.value)
                            );

                            return (
                              <Box key={group.id} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'background.default' }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2, gap: 2 }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
                                    <Avatar
                                      sx={{
                                        width: 32, height: 32, fontSize: 14, fontWeight: 700,
                                        bgcolor: group.color || 'grey.300',
                                        color: group.color ? 'contrastText' : 'inherit'
                                      }}
                                    >
                                      {group.color ? group.color.charAt(0).toUpperCase() : <CloudUploadIcon />}
                                    </Avatar>
                                    {colorOptions.length > 0 ? (
                                      <FormControl fullWidth>
                                        <InputLabel>Color Name</InputLabel>
                                        <Select
                                          label="Color Name"
                                          value={group.color}
                                          onChange={(e) => updateColorGroup(groupIndex, 'color', e.target.value)}
                                          MenuProps={menuPropsDownward}
                                        >
                                          <MenuItem value="">Select color</MenuItem>
                                          {availableColorOptions.map(option => (
                                            <MenuItem key={option.id} value={option.value}>{option.value}</MenuItem>
                                          ))}
                                        </Select>
                                      </FormControl>
                                    ) : (
                                      <TextField
                                        label="Color Name"
                                        value={group.color}
                                        onChange={(e) => updateColorGroup(groupIndex, 'color', e.target.value)}
                                        fullWidth
                                        placeholder="Black"
                                      />
                                    )}
                                  </Box>
                                  <IconButton color="error" onClick={() => removeColorGroup(groupIndex)}>
                                    <DeleteIcon />
                                  </IconButton>
                                </Box>

                                <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
                                  Upload {group.color || 'Color'} Images (Up to 6)
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                  <strong>Requirements:</strong> Min 500x500px (1:1 Square Ratio), Max 5MB per image.
                                </Typography>

                                {(existingColorImages.length > 0 || colorFiles[group.color]?.length > 0) && (
                                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                                    {existingColorImages.map(img => (
                                      <Box key={img.id} sx={{ position: 'relative' }}>
                                        <Box component="img" src={getAssetUrl(img.image_url)} sx={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 1, border: '1px solid', borderColor: 'divider' }} />
                                        <IconButton size="small" color="error" onClick={() => handleDeleteImage(img.id)} sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'background.paper', boxShadow: 1, p: 0.3 }}>
                                          <DeleteIcon sx={{ fontSize: 14 }} />
                                        </IconButton>
                                      </Box>
                                    ))}
                                    {(colorFiles[group.color] || []).map((file, i) => (
                                      <Box key={`color-file-${i}`} sx={{ position: 'relative' }}>
                                        <Box component="img" src={URL.createObjectURL(file)} sx={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 1, border: '1px solid', borderColor: 'divider' }} />
                                        <IconButton size="small" color="error" onClick={() => removeColorFile(group.color, i)} sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'background.paper', boxShadow: 1, p: 0.3 }}>
                                          <DeleteIcon sx={{ fontSize: 14 }} />
                                        </IconButton>
                                      </Box>
                                    ))}
                                  </Box>
                                )}

                                <Button
                                  variant="outlined"
                                  component="label"
                                  startIcon={<CloudUploadIcon />}
                                  size="small"
                                  disabled={(existingColorImages.length + (colorFiles[group.color]?.length || 0)) >= MAX_PRODUCT_IMAGES}
                                  sx={secondaryButtonStyle}
                                >
                                  Upload {group.color || 'Color'} Photos (Max 6)
                                  <input type="file" hidden multiple accept="image/*" onChange={handleColorFileChange(group.color)} />
                                </Button>

                                <Box sx={{ mt: 2 }}>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                    <Typography variant="body2" fontWeight={700}>{sizeLabel}s</Typography>
                                    <Button size="small" startIcon={<AddIcon />} onClick={() => addSizeToColorGroup(groupIndex)} sx={secondaryButtonStyle}>
                                      Add {sizeLabel}
                                    </Button>
                                  </Box>

                                  {group.sizes.length > 0 ? (
                                    <TableContainer sx={{ overflowX: 'auto' }}>
                                      <Table size="small" sx={{ minWidth: 760 }}>
                                        <TableHead>
                                          <TableRow>
                                            <TableCell sx={{ minWidth: 120 }}>{sizeLabel}</TableCell>
                                            <TableCell sx={{ minWidth: 110 }}>Stock</TableCell>
                                            <TableCell sx={{ minWidth: 120 }}>Price (₹)</TableCell>
                                            <TableCell sx={{ minWidth: 130 }}>Compare (₹)</TableCell>
                                            <TableCell sx={{ minWidth: 140 }}>SKU</TableCell>
                                            <TableCell align="right">Actions</TableCell>
                                          </TableRow>
                                        </TableHead>
                                        <TableBody>
                                          {group.sizes.map((sizeRow, sizeIndex) => {
                                            const sizeMrpError = getVariantMrpError(sizeRow.price, sizeRow.compare_price);
                                            return (
                                            <TableRow key={sizeIndex}>
                                              <TableCell>
                                                {sizeOptions.length > 0 ? (
                                                  <FormControl fullWidth size="small">
                                                    <Select
                                                      value={sizeRow.size}
                                                      onChange={(e) => updateColorGroupSize(groupIndex, sizeIndex, 'size', e.target.value)}
                                                      displayEmpty
                                                      MenuProps={menuPropsDownward}
                                                    >
                                                      <MenuItem value="">{sizeLabel}</MenuItem>
                                                      {sizeOptions.map(option => (
                                                        <MenuItem key={option.id} value={option.value}>{option.value}</MenuItem>
                                                      ))}
                                                    </Select>
                                                  </FormControl>
                                                ) : (
                                                  <TextField size="small" placeholder={sizeLabel} value={sizeRow.size} onChange={(e) => updateColorGroupSize(groupIndex, sizeIndex, 'size', e.target.value)} />
                                                )}
                                              </TableCell>
                                              <TableCell>
                                                <TextField size="small" type="number" value={sizeRow.stock_quantity} onChange={(e) => updateColorGroupSize(groupIndex, sizeIndex, 'stock_quantity', e.target.value)} inputProps={{ min: 0 }} />
                                              </TableCell>
                                              <TableCell>
                                                <TextField size="small" type="number" value={sizeRow.price} onChange={(e) => updateColorGroupSize(groupIndex, sizeIndex, 'price', e.target.value)} inputProps={{ min: 0, step: 0.01 }} error={!!sizeMrpError} />
                                                <VariantNetPayout price={sizeRow.price} gstRate={isEnrollmentSeller ? 0 : form.gst_rate} isEnrollmentSeller={isEnrollmentSeller} />
                                              </TableCell>
                                              <TableCell>
                                                <TextField size="small" type="number" value={sizeRow.compare_price || ''} onChange={(e) => updateColorGroupSize(groupIndex, sizeIndex, 'compare_price', e.target.value)} inputProps={{ min: 0, step: 0.01 }} error={!!sizeMrpError} helperText={sizeMrpError || ''} />
                                              </TableCell>
                                              <TableCell>
                                                <TextField size="small" placeholder="SKU" value={sizeRow.sku || ''} onChange={(e) => updateColorGroupSize(groupIndex, sizeIndex, 'sku', e.target.value)} />
                                              </TableCell>
                                              <TableCell align="right">
                                                <IconButton color="error" size="small" onClick={() => removeColorGroupSize(groupIndex, sizeIndex)}>
                                                  <DeleteIcon fontSize="small" />
                                                </IconButton>
                                              </TableCell>
                                            </TableRow>
                                            );
                                          })}
                                        </TableBody>
                                      </Table>
                                    </TableContainer>
                                  ) : (
                                    <Typography variant="body2" color="text.secondary">No sizes added for this color yet.</Typography>
                                  )}
                                </Box>
                              </Box>
                            );
                          })}

                          {colorGroups.length === 0 && (
                            <Typography variant="body2" color="text.secondary">
                              Add a color variant to create color-specific galleries and size stock.
                            </Typography>
                          )}
                        </Stack>
                      </Box>
                    )}

                    {/* Generic variants */}
                    {!isFashionVariantCategory && hasVariants && (
                      <Box sx={{ mt: 3, pt: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                        <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2 }}>
                          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
                            ℹ️ Variant Pricing & Inventory Guidance
                          </Typography>
                          <Typography variant="body2" component="div">
                            • Each variant below has its own independent <strong>Price</strong> and <strong>Stock Quantity</strong>.<br/>
                            • Customer purchases and inventory tracking are managed per individual variant row.<br/>
                            • Top Selling Price pre-fills new variants automatically as a starting price.<br/>
                            • The primary image of your first variant will automatically serve as the main product thumbnail across search results and catalog pages.
                          </Typography>
                        </Alert>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                          <Typography variant="subtitle2" fontWeight={700} ref={registerField('variants')}>Product Variants</Typography>
                          <Button variant="outlined" size="small" onClick={generateVariants} sx={secondaryButtonStyle}>Generate Combinations</Button>
                        </Box>

                        {variants.length > 0 ? (
                          <TableContainer sx={{ overflowX: 'auto' }}>
                            <Table size="small" sx={{ minWidth: 600 }}>
                              <TableHead>
                                <TableRow>
                                  <TableCell>Variant</TableCell>
                                  <TableCell>SKU</TableCell>
                                  <TableCell>Price (₹)</TableCell>
                                  <TableCell>Compare (₹)</TableCell>
                                  <TableCell>Stock</TableCell>
                                  <TableCell>Image</TableCell>
                                  <TableCell align="right">Actions</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {variants.map((variant, idx) => {
                                  const variantMrpError = getVariantMrpError(variant.price, variant.compare_price);
                                  return (
                                  <TableRow key={idx}>
                                    <TableCell>{Object.entries(variant.variant_attributes).map(([k, v]) => `${v}`).join(' / ')}</TableCell>
                                    <TableCell>
                                      <TextField size="small" placeholder="SKU" value={variant.sku || ''} onChange={(e) => updateVariant(idx, 'sku', e.target.value)} />
                                    </TableCell>
                                    <TableCell>
                                      <TextField size="small" type="number" placeholder="Price" value={variant.price} onChange={(e) => updateVariant(idx, 'price', e.target.value)} inputProps={{ min: 0 }} error={!!variantMrpError} />
                                      <VariantNetPayout price={variant.price} gstRate={isEnrollmentSeller ? 0 : form.gst_rate} isEnrollmentSeller={isEnrollmentSeller} />
                                    </TableCell>
                                    <TableCell>
                                      <TextField size="small" type="number" placeholder="Compare" value={variant.compare_price || ''} onChange={(e) => updateVariant(idx, 'compare_price', e.target.value)} inputProps={{ min: 0 }} error={!!variantMrpError} helperText={variantMrpError || ''} />
                                    </TableCell>
                                    <TableCell>
                                      <TextField size="small" type="number" placeholder="Stock" value={variant.stock_quantity} onChange={(e) => updateVariant(idx, 'stock_quantity', e.target.value)} inputProps={{ min: 0 }} />
                                    </TableCell>
                                    <TableCell>
                                      <VariantImageUpload url={variant.image_url} onUpload={(url) => updateVariant(idx, 'image_url', url)} onRemove={() => updateVariant(idx, 'image_url', '')} />
                                    </TableCell>
                                    <TableCell align="right">
                                      <IconButton color="error" size="small" onClick={() => setVariants(prev => prev.filter((_, i) => i !== idx))}>
                                        <DeleteIcon fontSize="small" />
                                      </IconButton>
                                    </TableCell>
                                  </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </TableContainer>
                        ) : (
                          <Typography variant="body2" color="text.secondary">No variants generated yet.</Typography>
                        )}
                      </Box>
                    )}

                    <Divider sx={{ my: 2 }} />
                    <CustomSpecsEditor
                      customSpecs={customSpecs}
                      onChange={handleCustomSpecChange}
                      onAdd={() => setCustomSpecs((prev) => [...prev, emptyCustomSpec()])}
                      onRemove={(index) => setCustomSpecs((prev) => prev.filter((_, i) => i !== index))}
                    />
                  </CardContent>
                </Card>
              )}

              {/* Shipping & Delivery card (only for self-shipping) */}
              {shippingPreference === 'self' && (
                <Card sx={{ mb: 3 }}>
                  <CardContent>
                    <Typography variant="h6" fontWeight={700} gutterBottom>Shipping & Delivery</Typography>
                    <Divider sx={{ mb: 2 }} />

                    <FormControlLabel
                      control={
                        <Switch
                          checked={form.delivery_type === 'free'}
                          onChange={(e) => setForm((prev) => ({
                            ...prev,
                            delivery_type: e.target.checked ? 'free' : 'fixed',
                            delivery_charge: e.target.checked ? '' : prev.delivery_charge,
                            free_delivery_min_order: e.target.checked ? '' : prev.free_delivery_min_order,
                          }))}
                        />
                      }
                      label="Free delivery"
                      sx={{ mb: 1 }}
                    />

                    {form.delivery_type !== 'free' && (
                      <Grid container spacing={2}>
                        <Grid item xs={12}>
                          <FormControl fullWidth>
                            <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>Delivery Rule</Typography>
                            <RadioGroup
                              row
                              value={form.delivery_type}
                              onChange={(e) => setForm((prev) => ({ ...prev, delivery_type: e.target.value }))}
                            >
                              <FormControlLabel value="fixed" control={<Radio size="small" />} label="Fixed charge" />
                              <FormControlLabel value="conditional" control={<Radio size="small" />} label="Free above order value" />
                            </RadioGroup>
                          </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={6}>
                          <TextField
                            label="Delivery Charge (₹)"
                            type="number"
                            value={form.delivery_charge}
                            onChange={handleChange('delivery_charge')}
                            fullWidth
                            inputRef={registerField('delivery_charge')}
                            error={!!fieldErrors.delivery_charge}
                            helperText={fieldErrors.delivery_charge || ''}
                            inputProps={{ min: 0, step: 0.01 }}
                          />
                        </Grid>
                        {form.delivery_type === 'conditional' && (
                          <Grid item xs={12} sm={6}>
                            <TextField
                              label="Free Delivery Above (₹)"
                              type="number"
                              value={form.free_delivery_min_order}
                              onChange={handleChange('free_delivery_min_order')}
                              fullWidth
                              inputRef={registerField('free_delivery_min_order')}
                              error={!!fieldErrors.free_delivery_min_order}
                              helperText={fieldErrors.free_delivery_min_order || ''}
                              inputProps={{ min: 0, step: 0.01 }}
                            />
                          </Grid>
                        )}
                      </Grid>
                    )}

                    {/* Enrollment ID sellers: intrastate only, so the state is locked to their
                        registered state and only pincode-level overrides are configurable. */}
                    {form.delivery_type !== 'free' && isEnrollmentSeller && (
                      <Box sx={{ mt: 3 }}>
                        <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>
                          District / Pincode Delivery Charges
                        </Typography>
                        {lockedSellerState ? (
                          <>
                            <TextField
                              size="small"
                              label="State"
                              value={lockedSellerState}
                              disabled
                              InputProps={{ readOnly: true }}
                              helperText="Your registered state. Enrollment ID sellers deliver within this state only."
                              sx={{ mb: 2, width: { xs: '100%', sm: 320 } }}
                            />
                            <PincodeRulesEditor
                              state={lockedSellerState}
                              value={lockedStateRule?.pincode_rules || []}
                              onChange={(nextGroups) => setShippingRules((prev) => {
                                const base = prev.find((r) => r.state === lockedSellerState) || prev[0];
                                return [{
                                  state: lockedSellerState,
                                  delivery_type: base?.delivery_type || form.delivery_type || 'fixed',
                                  delivery_charge: base?.delivery_charge ?? '',
                                  free_delivery_min_order: base?.free_delivery_min_order ?? '',
                                  pincode_rules: nextGroups,
                                }];
                              })}
                            />
                          </>
                        ) : (
                          <Alert severity="info">
                            Add your registered state in your seller profile to set district and pincode delivery charges.
                          </Alert>
                        )}
                      </Box>
                    )}

                    {/* State-wise Shipping Rules (only for GSTIN sellers; Enrollment ID sellers use single common charge) */}
                    {form.delivery_type !== 'free' && !isEnrollmentSeller && (
                      <Box sx={{ mt: 3 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Typography variant="body2" fontWeight={700}>State-wise Delivery Charges</Typography>
                          <Button
                            variant="outlined"
                            size="small"
                            startIcon={<AddIcon />}
                            sx={secondaryButtonStyle}
                            onClick={() => setShippingRules(prev => [...prev, { state: '', delivery_type: 'free', delivery_charge: '', free_delivery_min_order: '', pincode_rules: [] }])}
                          >
                            Add State Rule
                          </Button>
                        </Box>
                        {shippingRules.length > 0 && (
                          <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
                            <Table size="small" sx={{ minWidth: 600 }}>
                              <TableHead sx={{ bgcolor: 'background.default' }}>
                                <TableRow>
                                  <TableCell>State</TableCell>
                                  <TableCell>Type</TableCell>
                                  <TableCell>Charge / Threshold</TableCell>
                                  <TableCell>Pincodes</TableCell>
                                  <TableCell align="right">Action</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {shippingRules.map((rule, idx) => (
                                  <Fragment key={idx}>
                                  <TableRow>
                                    <TableCell sx={{ minWidth: 220 }}>
  <Autocomplete
    size="small"
    fullWidth
    openOnFocus
    autoHighlight
    options={INDIAN_STATES}
    value={rule.state || null}
    onChange={(_, newVal) => {
      setShippingRules(prev =>
        prev.map((r, i) => (i === idx ? { ...r, state: newVal || '', pincode_rules: [] } : r))
      );
    }}
    getOptionDisabled={(option) =>
      shippingRules.some((r, i) => i !== idx && r.state === option)
    }
    noOptionsText="No states found"
    ListboxProps={{ style: { maxHeight: 250 } }}
     slotProps={{
      popper: {
        placement: 'bottom-start',
        modifiers: [
          { name: 'flip', enabled: false },
          { name: 'preventOverflow', enabled: false },
        ],
        style: { width: 260 },
      },
    }}
    renderInput={(params) => (
      <TextField {...params} placeholder="Search state..." />
    )}
  />
</TableCell>
                                    <TableCell sx={{ minWidth: 130 }}>
                                      <FormControl fullWidth size="small">
                                        <Select
                                          value={rule.delivery_type}
                                          onChange={(e) => {
                                            const newRules = [...shippingRules];
                                            newRules[idx].delivery_type = e.target.value;
                                            if (e.target.value === 'free') {
                                              newRules[idx].delivery_charge = '';
                                              newRules[idx].free_delivery_min_order = '';
                                            }
                                            setShippingRules(newRules);
                                          }}
                                          MenuProps={menuPropsDownward}
                                        >
                                          <MenuItem value="free">Free</MenuItem>
                                          <MenuItem value="fixed">Fixed</MenuItem>
                                          <MenuItem value="conditional">Conditional</MenuItem>
                                        </Select>
                                      </FormControl>
                                    </TableCell>
                                    <TableCell sx={{ minWidth: 180 }}>
                                      <Box sx={{ display: 'flex', gap: 1 }}>
                                        {rule.delivery_type !== 'free' && (
                                          <TextField
                                            size="small"
                                            placeholder="Charge (₹)"
                                            type="number"
                                            value={rule.delivery_charge}
                                            onChange={(e) => {
                                              const newRules = [...shippingRules];
                                              newRules[idx].delivery_charge = e.target.value;
                                              setShippingRules(newRules);
                                            }}
                                            inputProps={{ min: 0, step: 0.01 }}
                                          />
                                        )}
                                        {rule.delivery_type === 'conditional' && (
                                          <TextField
                                            size="small"
                                            placeholder="Above (₹)"
                                            type="number"
                                            value={rule.free_delivery_min_order}
                                            onChange={(e) => {
                                              const newRules = [...shippingRules];
                                              newRules[idx].free_delivery_min_order = e.target.value;
                                              setShippingRules(newRules);
                                            }}
                                            inputProps={{ min: 0, step: 0.01 }}
                                          />
                                        )}
                                      </Box>
                                    </TableCell>
                                    <TableCell sx={{ minWidth: 170 }}>
                                      <Button
                                        size="small"
                                        variant={expandedPincodeRules[idx] ? "contained" : "outlined"}
                                        disabled={!rule.state}
                                        sx={{
                                          ...(expandedPincodeRules[idx] ? primaryButtonStyle : secondaryButtonStyle),
                                          height: 40,
                                          whiteSpace: "nowrap",
                                          px: 1.5,
                                        }}
                                        endIcon={<ExpandMoreIcon sx={{ transform: expandedPincodeRules[idx] ? "rotate(180deg)" : "none", transition: "transform .2s" }} />}
                                        onClick={() => setExpandedPincodeRules(prev => ({ ...prev, [idx]: !prev[idx] }))}
                                      >
                                        {(rule.pincode_rules || []).length > 0
                                          ? `${(rule.pincode_rules || []).reduce((n, g) => n + (g.pincodes?.length || 0), 0)} pincodes`
                                          : "Add"}
                                      </Button>
                                    </TableCell>
                                    <TableCell align="right">
                                      <IconButton size="small" color="error" onClick={() => {
                                        setShippingRules(prev => prev.filter((_, i) => i !== idx));
                                        setExpandedPincodeRules({});
                                      }}>
                                        <DeleteIcon fontSize="small" />
                                      </IconButton>
                                    </TableCell>
                                  </TableRow>
                                  {expandedPincodeRules[idx] && (
                                    <TableRow>
                                      <TableCell colSpan={5} sx={{ bgcolor: "background.default", py: 2 }}>
                                        <PincodeRulesEditor
                                          state={rule.state}
                                          value={rule.pincode_rules || []}
                                          onChange={(nextGroups) => setShippingRules(prev =>
                                            prev.map((r, i) => (i === idx ? { ...r, pincode_rules: nextGroups } : r))
                                          )}
                                        />
                                      </TableCell>
                                    </TableRow>
                                  )}
                                  </Fragment>
                                ))}
                              </TableBody>
                            </Table>
                          </TableContainer>
                        )}
                      </Box>
                    )}

                    {/* Shipping Summary Preview */}
                    <Box sx={{ mt: 2, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                      <Typography variant="body2" fontWeight={700} gutterBottom>Shipping Summary Preview</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Product ₹{Number(form.price || 0).toLocaleString('en-IN')}
                      </Typography>
                      <Typography variant="body2" color={deliverySummary.deliveryCharge === 0 ? 'success.main' : 'text.secondary'}>
                        Delivery {deliverySummary.deliveryCharge === 0 ? 'Free' : `₹${deliverySummary.deliveryCharge.toLocaleString('en-IN')}`}
                      </Typography>
                      <Typography variant="subtitle2" fontWeight={700}>
                        Total ₹{deliverySummary.total.toLocaleString('en-IN')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">{deliverySummary.label}</Typography>
                    </Box>
                  </CardContent>
                </Card>
              )}
              {/* Warranty */}
              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700} gutterBottom>Warranty</Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Grid container spacing={2}>

                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Warranty type</InputLabel>
                        <Select
                          value={form.warranty_type || 'none'}
                          label="Warranty type"
                          onChange={handleChange('warranty_type')}
                          MenuProps={menuPropsDownward}
                        >
                          <MenuItem value="none">No warranty</MenuItem>
                          <MenuItem value="seller">Seller warranty</MenuItem>
                          <MenuItem value="brand">Brand warranty</MenuItem>
                          <MenuItem value="manufacturer">Manufacturer warranty</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>

                    {form.warranty_type && form.warranty_type !== 'none' && (
                      <Grid item xs={12} sm={6}>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <TextField
                            label="Duration"
                            type="number"
                            value={form.warranty_duration}
                            onChange={handleChange('warranty_duration')}
                            inputProps={{ min: 1 }}
                            sx={{ flex: 1 }}
                            placeholder="e.g. 12"
                          />
                          <FormControl sx={{ minWidth: 110 }}>
                            <InputLabel>Unit</InputLabel>
                            <Select
                              value={form.warranty_duration_unit}
                              label="Unit"
                              onChange={handleChange('warranty_duration_unit')}
                              MenuProps={menuPropsDownward}
                            >
                              <MenuItem value="days">Days</MenuItem>
                              <MenuItem value="months">Months</MenuItem>
                              <MenuItem value="years">Years</MenuItem>
                            </Select>
                          </FormControl>
                        </Box>
                      </Grid>
                    )}

                    {form.warranty_type && form.warranty_type !== 'none' && (
                      <Grid item xs={12}>
                        <TextField
                          label="What's covered (optional)"
                          value={form.warranty_description}
                          onChange={handleChange('warranty_description')}
                          fullWidth
                          multiline
                          rows={2}
                          placeholder="e.g. Manufacturing defects, parts replacement"
                        />
                      </Grid>
                    )}

                  </Grid>
                </CardContent>
              </Card>

              {/* General images gallery */}
              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700} gutterBottom ref={registerField('images')}>Product Images (General)</Typography>
                  <Divider sx={{ mb: 2 }} />

                  {hasVariants ? (
                    <Alert severity="info" sx={{ borderRadius: 2 }}>
                      📸 <strong>Variants Active</strong>: Images are uploaded directly inside each variant/color block in the section below.
                    </Alert>
                  ) : (
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', md: 'center' }}>
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, minmax(72px, 1fr))',
                          gap: 1,
                          width: { xs: '100%', md: 248 },
                        }}
                      >
                        {Array.from({ length: MAX_PRODUCT_IMAGES }).map((_, index) => {
                          const generalDbImages = images.filter(img => !img.color);
                          const preview = index < generalDbImages.length
                            ? getAssetUrl(generalDbImages[index].image_url)
                            : index - generalDbImages.length < newFiles.length
                              ? URL.createObjectURL(newFiles[index - generalDbImages.length])
                              : null;

                          return (
                            <Box
                              key={index}
                              sx={{
                                width: '100%',
                                aspectRatio: '1 / 1',
                                borderRadius: 2,
                                border: 1,
                                borderColor: 'divider',
                                bgcolor: 'background.default',
                                overflow: 'hidden',
                                display: 'grid',
                                placeItems: 'center',
                                position: 'relative'
                              }}
                            >
                              {preview ? (
                                <>
                                  <Box
                                    component="img"
                                    src={preview}
                                    alt={`Product preview ${index + 1}`}
                                    sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  />
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => {
                                      if (index < generalDbImages.length) {
                                        handleDeleteImage(generalDbImages[index].id);
                                      } else {
                                        removeNewFile(index - generalDbImages.length);
                                      }
                                    }}
                                    sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'background.paper', boxShadow: 1, p: 0.3 }}
                                  >
                                    <DeleteIcon sx={{ fontSize: 14 }} />
                                  </IconButton>
                                </>
                              ) : (
                                <Typography sx={{ fontSize: 12, color: 'text.disabled', fontWeight: 600 }}>
                                  {index === 0 ? (form.name?.[0]?.toUpperCase() || 'P') : '+'}
                                </Typography>
                              )}
                            </Box>
                          );
                        })}
                      </Box>

                      <Stack spacing={1.25} sx={{ flex: 1, width: '100%' }}>
                        <Button variant="outlined" component="label" sx={{ alignSelf: 'flex-start', ...secondaryButtonStyle }}>
                          Upload Up To 6 Images
                          <input
                            hidden
                            multiple
                            accept="image/png,image/jpeg,image/jpg,image/webp"
                            type="file"
                            onChange={handleFileChange}
                          />
                        </Button>

                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          <strong>Requirements:</strong> {productDimReq}, {productSizeReq}.
                        </Typography>

                        {imageErrs.map((err, i) => (
                          <Typography key={i} variant="caption" color="error" sx={{ display: 'block', fontWeight: 600 }}>
                            {err}
                          </Typography>
                        ))}

                        <Typography variant="body2" color="text.secondary">
                          The first image will be used as the main product image. You can keep selecting files until all 6 slots are filled.
                        </Typography>
                      </Stack>
                    </Stack>
                  )}
                </CardContent>
              </Card>

            </Box>
          </Grid>

          {/* Right - submit */}
          <Grid
            item
            xs={12}
            md={4}
            sx={{
              position: { xs: 'static', md: 'sticky' },
              top: '80px',
              alignSelf: 'flex-start',
              height: 'fit-content',
            }}
          >
            <Card sx={{ height: 'fit-content' }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} gutterBottom>
                  {isEdit ? 'Save Changes' : 'Publish Product'}
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {isEdit
                    ? 'Updates to approved products remain subject to admin review and product status.'
                    : 'Once created, the product is sent to admin as pending and will appear to buyers only after approval.'}
                </Typography>
                <Button
                  type="button"
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={saving}
                  sx={{ ...primaryButtonStyle, mb: 1 }}
                  onClick={() => handleSubmit()}
                >
                  {saving
                    ? <CircularProgress size={22} color="inherit" />
                    : isEdit ? 'Update Product' : 'Create Product'
                  }
                </Button>
                <Button
                  variant="outlined"
                  fullWidth
                  onClick={() => navigate('/products')}
                  disabled={saving}
                  sx={secondaryButtonStyle}
                >
                  Cancel
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      {/* Roomy description editor — line breaks and bullet points are kept as typed. */}
      <Dialog
        open={descDialogOpen}
        onClose={() => setDescDialogOpen(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Product Description</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Press Enter for a new line. Start a line with <strong>*</strong> or <strong>-</strong> to make it a bullet
            point — buyers see your points exactly line by line.
          </Typography>
          <TextField
            value={descDraft}
            onChange={(e) => setDescDraft(e.target.value)}
            fullWidth
            multiline
            minRows={14}
            maxRows={24}
            autoFocus
            placeholder={'* 100% cotton fabric\n* Machine washable\n* Available in 5 colours'}
            sx={formFocusStyles}
          />
          {descDraft.trim() && (
            <Box sx={{ mt: 2.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                Preview (as buyers will see it)
              </Typography>
              <Box
                sx={{
                  mt: 0.75, p: 1.5, borderRadius: 2, border: '1px solid',
                  borderColor: 'divider', bgcolor: 'background.default',
                  whiteSpace: 'pre-line', wordBreak: 'break-word',
                  fontSize: 14, lineHeight: 1.8,
                }}
              >
                {descDraft}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDescDialogOpen(false)} sx={secondaryButtonStyle}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              setForm(prev => ({ ...prev, description: descDraft }));
              setDescDialogOpen(false);
            }}
            sx={primaryButtonStyle}
          >
            Done
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ProductForm;