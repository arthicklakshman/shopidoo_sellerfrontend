import { useDeferredValue, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Avatar, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, IconButton, InputAdornment, Menu, MenuItem, Pagination, Skeleton, Stack, Tab, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { showToast } from '../../features/ui/uiSlice';
import { getErrorMessage } from '../../utils/getErrorMessage';
import { quickService } from '../../services/quick.service';
import { StatusChip, BUCKETS, OrderTimeline, PaymentChip, formatINR, formatDateTime, EmptyRow } from './quickUi';
import useLiveRefresh from '../../hooks/useLiveRefresh';

const TEAL = '#0B8457';
const GREEN_TEXT_BTN = { textTransform: 'none', fontWeight: 600, color: '#0B8457', '&:hover': { bgcolor: 'rgba(15, 185, 177, 0.08)' } };
const GREEN_FOCUS = {
  '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#0FB9B1' },
  '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0B8457' },
  '& .MuiInputLabel-root.Mui-focused': { color: '#0B8457' },
};
const head = { fontSize: 12, fontWeight: 600, color: 'text.secondary', py: 1.5, whiteSpace: 'nowrap' };

const TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'packed', label: 'Packed' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'failed', label: 'Failed' },
  { value: '', label: 'All' },
];

const COUNTERS = [
  { key: 'pending', label: 'Pending', color: '#D97706' },
  { key: 'confirmed', label: 'Confirmed', color: '#3B6BF6' },
  { key: 'packed', label: 'Packed', color: '#0891B2' },
  { key: 'out_for_delivery', label: 'Out for delivery', color: '#0D9488' },
  { key: 'delivered', label: 'Delivered', color: '#16A34A' },
  { key: 'cancelled', label: 'Cancelled', color: '#E5484D' },
  { key: 'failed', label: 'Failed', color: '#B91C1C' },
];

// What the seller can do next from each bucket (local delivery flow)
const NEXT = {
  pending: [{ status: 'confirmed', label: 'Confirm order' }, { status: 'cancelled', label: 'Cancel order', danger: true }],
  confirmed: [{ status: 'packed', label: 'Mark packed' }, { status: 'cancelled', label: 'Cancel order', danger: true }],
  packed: [{ status: 'out_for_delivery', label: 'Mark out for delivery' }],
  out_for_delivery: [{ status: 'delivered', label: 'Mark delivered' }],
};

const QuickOrders = () => {
  const dispatch = useDispatch();
  const [tab, setTab] = useState('pending'); // opens on Pending; All is the last tab
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [counters, setCounters] = useState({});
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState({ anchor: null, row: null });
  const [busyId, setBusyId] = useState(null);
  const [viewRow, setViewRow] = useState(null); // row shown in the status view dialog
  const [otpRow, setOtpRow] = useState(null); // row waiting for the delivery OTP
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  const load = () => {
    setLoading(true);
    quickService.orders({ page, limit: 10, status: tab || undefined, search: deferredSearch || undefined })
      .then(({ data }) => {
        setRows(data.data || []);
        setCounters(data.counters || {});
        setPagination(data.pagination || {});
      })
      .catch((err) => dispatch(showToast({ message: getErrorMessage(err), severity: 'error' })))
      .finally(() => setLoading(false));
  };
  useEffect(load, [page, tab, deferredSearch]);
  useLiveRefresh(['quick_new_order', 'order_status_update', 'order_delivered', 'shipment_status'], load); // new / changed QUICK orders appear without a page refresh

  const changeStatus = async (row, status) => {
    setMenu({ anchor: null, row: null });
    if (status === 'delivered') { setOtp(''); setOtpRow(row); return; } // needs the customer's OTP
    if (status === 'cancelled' && !window.confirm(`Cancel ${row.product.name} in order ${row.order_number}?`)) return;
    setBusyId(row.item_id);
    try {
      await quickService.updateItemStatus(row.item_id, status);
      dispatch(showToast({ message: 'Order updated.', severity: 'success' }));
      load();
    } catch (err) {
      dispatch(showToast({ message: getErrorMessage(err), severity: 'error' }));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelivered = async () => {
    if (!otpRow || otp.length !== 4) return;
    setOtpBusy(true);
    try {
      await quickService.deliverWithOtp(otpRow.item_id, otp);
      dispatch(showToast({ message: 'Marked delivered.', severity: 'success' }));
      setOtpRow(null);
      load();
    } catch (err) {
      dispatch(showToast({ message: getErrorMessage(err), severity: 'error' }));
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <Box>
      <Typography sx={{ fontSize: 24, fontWeight: 600 }}>QUICK Orders</Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary', mb: 2.5 }}>
        Local delivery orders. Pack quickly — customers were promised delivery within your area's commitment.
      </Typography>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        {COUNTERS.map((c) => (
          <Grid item xs={6} sm={4} md key={c.key}>
            <Card sx={{ p: 2, borderRadius: '14px', border: 1, borderColor: 'divider', boxShadow: 'none', borderLeft: `4px solid ${c.color}` }}>
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{c.label}</Typography>
              <Typography sx={{ fontSize: 24, fontWeight: 700, mt: 0.5 }}>{counters[c.key] ?? 0}</Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card sx={{ borderRadius: '14px', border: 1, borderColor: 'divider', boxShadow: 'none' }}>
        <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ md: 'center' }} sx={{ px: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={tab}
            onChange={(_, v) => { setTab(v); setPage(1); }}
            variant="scrollable"
            sx={{
              flex: 1, '& .MuiTab-root': { textTransform: 'none', fontSize: 13, minHeight: 50 },
              '& .Mui-selected': { color: `${TEAL} !important`, fontWeight: 600 }, '& .MuiTabs-indicator': { display: 'none' }, '& .MuiTab-root.Mui-selected': { boxShadow: `inset 0 -2px 0 ${TEAL}` },
            }}
          >
            {TABS.map((t) => <Tab key={t.value} value={t.value} label={t.label} />)}
          </Tabs>
          <TextField
            size="small" placeholder="Order ID, product or PIN" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            sx={{ my: 1, minWidth: 240, ...GREEN_FOCUS, '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> }}
          />
        </Stack>

        <TableContainer>
          <Table sx={{ minWidth: 1000 }}>
            <TableHead>
              <TableRow>
                {['S.No.', 'Order', 'Product', 'Customer', 'Delivery PIN', 'Amount', 'Payment', 'Status', 'Date', 'Action'].map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 10 }).map((__, j) => <TableCell key={j}><Skeleton height={28} /></TableCell>)}</TableRow>
              )) : rows.map((r, i) => (
                <TableRow key={r.item_id} hover>
                  <TableCell sx={{ color: 'text.secondary', fontWeight: 500, whiteSpace: 'nowrap' }}>{(page - 1) * 10 + i + 1}</TableCell>
                  <TableCell sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>#{r.order_number}</TableCell>
                  <TableCell sx={{ maxWidth: 240 }}>
                    <Stack direction="row" spacing={1.25} alignItems="center">
                      <Avatar variant="rounded" src={r.product.image} sx={{ width: 36, height: 36 }}>{r.product.name?.[0]}</Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: 14 }} noWrap>{r.product.name}</Typography>
                        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                          Qty {r.quantity}{r.variant ? ` · ${Object.values(r.variant).join(' / ')}` : ''}
                        </Typography>
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ fontSize: 14 }}>{r.customer?.name || '-'}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{r.customer?.phone || ''}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ fontSize: 14 }}>{r.pincode || '-'}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{r.service_area || ''}</Typography>
                  </TableCell>
                  <TableCell sx={{ fontSize: 14, fontWeight: 600 }}>{formatINR(r.total_price)}</TableCell>
                  <TableCell><PaymentChip value={r.payment} /></TableCell>
                  <TableCell>
                    {NEXT[r.display_status] ? (
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<KeyboardArrowDownIcon />}
                        disabled={busyId === r.item_id}
                        onClick={(e) => setMenu({ anchor: e.currentTarget, row: r })}
                        sx={{ textTransform: 'none', borderRadius: '8px', borderColor: TEAL, color: TEAL, whiteSpace: 'nowrap' }}
                      >
                        {BUCKETS[r.display_status || r.bucket]?.label || 'Status'}
                      </Button>
                    ) : (
                      <StatusChip bucket={r.display_status || r.bucket} />
                    )}
                    {r.bucket === 'delivered' && r.delivered_by && (
                      <Typography sx={{ fontSize: 11, color: 'text.secondary', mt: 0.5 }}>Delivered by {r.delivered_by === 'admin' ? 'admin' : 'seller'}</Typography>
                    )}
                  </TableCell>
                  <TableCell sx={{ fontSize: 13, color: 'text.secondary', whiteSpace: 'nowrap' }}>{formatDateTime(r.created_at)}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                    <IconButton size="small" onClick={() => setViewRow(r)} aria-label="View status" sx={{ border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <VisibilityOutlinedIcon fontSize="small" />
                    </IconButton>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {!loading && rows.length === 0 && <EmptyRow text="No QUICK orders here yet." />}
        {(pagination.totalPages || 0) > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <Pagination count={pagination.totalPages} page={page} onChange={(_, v) => setPage(v)} sx={{ '& .Mui-selected': { bgcolor: 'rgba(15, 185, 177, 0.18) !important', color: '#0B8457', fontWeight: 700 } }} />
          </Box>
        )}
      </Card>

      <Menu anchorEl={menu.anchor} open={Boolean(menu.anchor)} onClose={() => setMenu({ anchor: null, row: null })} disableScrollLock>
        {(NEXT[menu.row?.display_status] || []).map((a) => (
          <MenuItem key={a.status} onClick={() => changeStatus(menu.row, a.status)} sx={{ fontSize: 14, color: a.danger ? 'error.main' : 'inherit' }}>
            {a.label}
          </MenuItem>
        ))}
      </Menu>

      <Dialog open={Boolean(viewRow)} onClose={() => setViewRow(null)} maxWidth="sm" fullWidth>
        {viewRow && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              #{viewRow.order_number}
              <Typography sx={{ fontSize: 13, color: 'text.secondary', fontWeight: 400 }}>{formatDateTime(viewRow.created_at)}</Typography>
            </DialogTitle>
            <DialogContent>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <StatusChip bucket={viewRow.display_status || viewRow.bucket} />
                  <PaymentChip value={viewRow.payment} />
                  {viewRow.bucket === 'delivered' && viewRow.delivered_by && (
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Delivered by {viewRow.delivered_by === 'admin' ? 'admin' : 'seller'}</Typography>
                  )}
                </Stack>
                <Box sx={{ px: 0.5 }}>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 1 }}>Order status</Typography>
                  <OrderTimeline bucket={viewRow.bucket} display={viewRow.display_status} />
                </Box>
                <Divider />
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar variant="rounded" src={viewRow.product?.image} sx={{ width: 44, height: 44 }}>{viewRow.product?.name?.[0]}</Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }} noWrap>{viewRow.product?.name}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                      Qty {viewRow.quantity} × {formatINR(viewRow.unit_price)}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{formatINR(viewRow.total_price)}</Typography>
                </Stack>
                <Divider />
                <Grid container spacing={1.5}>
                  {[
                    ['Customer', viewRow.customer?.name],
                    ['Phone', viewRow.customer?.phone],
                    ['PIN code', viewRow.pincode],
                    ['Service area', viewRow.service_area],
                  ].map(([k, v]) => (
                    <Grid item xs={6} key={k}>
                      <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{k}</Typography>
                      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{v || '-'}</Typography>
                    </Grid>
                  ))}
                </Grid>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setViewRow(null)} sx={GREEN_TEXT_BTN}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog open={Boolean(otpRow)} onClose={() => !otpBusy && setOtpRow(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Enter delivery OTP</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 2 }}>
            Ask the customer for the 4-digit OTP shown under {otpRow?.product?.name || 'the product'} in their order, then type it here to mark it delivered.
          </Typography>
          <TextField
            autoFocus fullWidth label="Delivery OTP" value={otp} sx={GREEN_FOCUS}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => { if (e.key === 'Enter') confirmDelivered(); }}
            inputProps={{ inputMode: 'numeric', maxLength: 4, style: { letterSpacing: '0.5em', fontSize: 22, textAlign: 'center' } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOtpRow(null)} disabled={otpBusy} sx={GREEN_TEXT_BTN}>Cancel</Button>
          <Button variant="contained" onClick={confirmDelivered} disabled={otpBusy || otp.length !== 4} sx={{ bgcolor: '#0B8457', textTransform: 'none', '&:hover': { bgcolor: '#086b46' } }}>
            {otpBusy ? 'Checking...' : 'Mark delivered'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default QuickOrders;
