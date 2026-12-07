// pages/Quick/QuickCMS.jsx — seller: own shop banners (need admin approval)
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Alert, Avatar, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Skeleton, Stack,
  Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';

import { showToast } from '../../features/ui/uiSlice';
import { getErrorMessage } from '../../utils/getErrorMessage';
import { quickService } from '../../services/quick.service';
import { QUICK, PageHeader, cardSx, primaryBtnSx, ToneChip, EmptyRow } from './quickUi';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5001').replace(/\/api.*$/, '').replace(/\/+$/, '');
const imgUrl = (p) => {
  if (typeof p !== 'string' || !p.trim()) return '';
  if (/^https?:\/\//.test(p)) return p;
  return `${API_ORIGIN}/${p.replace(/\\/g, '/').replace(/^\/+/, '')}`;
};

// Where each banner shows + the image shape it needs (width : height)
const LOCATIONS = {
  store_top: { label: 'Above my products', w: 1200, h: 400 },
  store_bottom: { label: 'Below my products', w: 1200, h: 300 },
};
const MAX_MB = 5;
const emptyForm = { title: '', subtitle: '', button_text: '', redirect_url: '', location: '', status: 'active', position: 0 };

// checks size + shape of the picked image for the chosen location
const checkImage = (file, loc) => new Promise((resolve, reject) => {
  const rule = LOCATIONS[loc];
  if (!rule) return reject('Select a location first, so we know which image size is needed.');
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return reject('Please choose a PNG, JPG or WEBP image.');
  if (file.size > MAX_MB * 1024 * 1024) return reject(`Image is too big. Maximum ${MAX_MB} MB.`);
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onerror = () => { URL.revokeObjectURL(url); reject('Could not open this image.'); };
  img.onload = () => {
    URL.revokeObjectURL(url);
    const ratio = img.width / img.height; const want = rule.w / rule.h;
    if (img.width < rule.w || img.height < rule.h) return reject(`Image is too small. Minimum ${rule.w}×${rule.h}px (yours is ${img.width}×${img.height}px).`);
    if (Math.abs(ratio - want) / want > 0.06) return reject(`Wrong shape. Use the same shape as ${rule.w}×${rule.h}px (yours is ${img.width}×${img.height}px).`);
    resolve(file);
  };
  img.src = url;
});

// Shopidoo green accents (replaces default purple)
const GREEN_FOCUS = {
  '& label.Mui-focused': { color: '#0B8457' },
  '& .MuiOutlinedInput-root': {
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0B8457' },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#0FB9B1' },
  },
};
const GREEN_MENU_PROPS = {
  slotProps: {
    paper: {
      sx: {
        '& .MuiMenuItem-root:hover': { bgcolor: 'rgba(15, 185, 177, 0.12)' },
        '& .MuiMenuItem-root.Mui-selected': { bgcolor: 'rgba(15, 185, 177, 0.18)', color: '#0B8457' },
        '& .MuiMenuItem-root.Mui-selected:hover': { bgcolor: 'rgba(15, 185, 177, 0.24)' },
      },
    },
  },
};
const GREEN_TEXT_BTN = { textTransform: 'none', fontWeight: 600, color: '#0B8457', '&:hover': { bgcolor: 'rgba(15, 185, 177, 0.08)' } };

const approvalTone = { pending: 'amber', approved: 'green', rejected: 'red' };

const QuickCMS = () => {
  const dispatch = useDispatch();
  const toast = (message, severity = 'success') => dispatch(showToast({ message, severity }));
  const fileRef = useRef(null);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [imgError, setImgError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await quickService.cmsList();
      setRows(res?.data?.data || []);
    } catch (e) { toast(getErrorMessage(e), 'error'); } finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const openAdd = () => {
    setEditing(null); setForm(emptyForm); setFile(null); setPreview(''); setImgError(''); setSaveError(''); setOpen(true);
  };
  const openEdit = (b) => {
    setEditing(b);
    setForm({ title: b.title || '', subtitle: b.subtitle || '', button_text: b.button_text || '', redirect_url: b.redirect_url || '',
      location: b.location, status: b.status || 'active', position: b.position || 0 });
    setFile(null); setPreview(imgUrl(b.image)); setImgError(''); setSaveError(''); setOpen(true);
  };

  const pickFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { const ok = await checkImage(f, form.location); setFile(ok); setPreview(URL.createObjectURL(ok)); setImgError(''); }
    catch (m) { setImgError(String(m)); }
  };

  const save = async () => {
    setSaveError('');
    if (!form.title.trim()) return setSaveError('Banner title is required.');
    if (!form.location) return setSaveError('Please choose a location.');
    if (!editing && !file) return setSaveError('Please upload a banner image.');
    if (editing && editing.location !== form.location && !file) return setSaveError('You changed the location, so please upload an image in the new size.');
    const fd = new FormData();
    Object.entries({ ...form, title: form.title.trim() }).forEach(([k, v]) => fd.append(k, v ?? ''));
    if (file) fd.append('image', file);
    setSaving(true);
    try {
      const res = editing ? await quickService.cmsUpdate(editing.id, fd) : await quickService.cmsCreate(fd);
      toast(editing ? (res?.data?.data?.sent_for_approval ? 'Banner updated. It is waiting for admin approval.' : 'Banner updated.') : 'Banner added. It goes live after admin approval.');
      setOpen(false); load();
    } catch (e) { setSaveError(getErrorMessage(e)); } finally { setSaving(false); }
  };

  const remove = async (b) => {
    if (!window.confirm('Delete this banner?')) return;
    try { await quickService.cmsDelete(b.id); toast('Banner deleted.'); load(); } catch (e) { toast(getErrorMessage(e), 'error'); }
  };

  const toggleActive = async (b) => {
    const fd = new FormData();
    ['title', 'subtitle', 'button_text', 'redirect_url', 'location', 'position'].forEach((k) => fd.append(k, b[k] ?? ''));
    fd.append('status', b.status === 'active' ? 'inactive' : 'active');
    try { await quickService.cmsUpdate(b.id, fd); load(); } catch (e) { toast(getErrorMessage(e), 'error'); }
  };

  const rule = LOCATIONS[form.location];

  return (
    <Box>
      <PageHeader eyebrow="QUICK / Minutes" title="QUICK CMS" subtitle="Banners for your shop in Minutes. New and changed banners go live after admin approval."
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={primaryBtnSx}>Add banner</Button>} />

      <Card sx={{ ...cardSx, p: { xs: 1.5, md: 2.5 } }}>
        {loading ? <Skeleton variant="rounded" height={160} /> : rows.length === 0 ? (
          <EmptyRow text="No banners yet. Add your first banner." />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Banner</TableCell><TableCell>Location</TableCell>
                  <TableCell>Order</TableCell><TableCell>Live</TableCell><TableCell>Approval</TableCell><TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((b) => (
                  <TableRow key={b.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar variant="rounded" src={imgUrl(b.image)} sx={{ width: 88, height: 38, borderRadius: 1, border: 1, borderColor: 'divider' }}><ImageOutlinedIcon fontSize="small" /></Avatar>
                        <Box><Typography fontWeight={600} fontSize={14}>{b.title}</Typography>
                          {b.subtitle && <Typography variant="caption" color="text.secondary">{b.subtitle}</Typography>}</Box>
                      </Stack>
                    </TableCell>
                    <TableCell>{LOCATIONS[b.location]?.label || b.location}</TableCell>
                    <TableCell>{b.position}</TableCell>
                    <TableCell><Switch size="small" checked={b.status === 'active'} onChange={() => toggleActive(b)} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0B8457' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#0FB9B1' } }} /></TableCell>
                    <TableCell>
                      <ToneChip label={b.approval_status || 'approved'} tone={approvalTone[b.approval_status || 'approved']} />
                      {b.approval_status === 'pending' && <Typography variant="caption" color="text.secondary" display="block">Waiting for admin approval</Typography>}
                      {b.approval_status === 'rejected' && b.rejection_reason && <Typography variant="caption" color="error" display="block">Reason: {b.rejection_reason}</Typography>}
                    </TableCell>
                    <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Edit"><IconButton onClick={() => openEdit(b)}><EditOutlinedIcon /></IconButton></Tooltip>
                      <Tooltip title="Delete"><IconButton color="error" onClick={() => remove(b)}><DeleteOutlineIcon /></IconButton></Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editing ? 'Edit banner' : 'Add banner'}</DialogTitle>
        <DialogContent>
          {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
          {!editing && <Alert severity="info" sx={{ mb: 2 }}>New banners are shown on your shop only after admin approval.</Alert>}
          {editing?.approval_status === 'approved' && <Alert severity="info" sx={{ mb: 2 }}>Changing the title, text, link, image or location sends this banner for admin approval again.</Alert>}

          <TextField fullWidth select margin="dense" label="Location" value={form.location} sx={GREEN_FOCUS} SelectProps={{ MenuProps: GREEN_MENU_PROPS }}
            onChange={(e) => { setForm({ ...form, location: e.target.value }); if (file) { setFile(null); setPreview(editing ? imgUrl(editing.image) : ''); setImgError('Location changed. Please upload an image in the new size.'); } }}>
            {Object.entries(LOCATIONS).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
          </TextField>
          <TextField fullWidth margin="dense" label="Title" sx={GREEN_FOCUS} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} inputProps={{ maxLength: 150 }} />
          <TextField fullWidth margin="dense" label="Sub text (optional)" sx={GREEN_FOCUS} value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} inputProps={{ maxLength: 255 }} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
            <TextField fullWidth margin="none" label="Button text (optional)" sx={GREEN_FOCUS} placeholder="Shop Now" value={form.button_text} onChange={(e) => setForm({ ...form, button_text: e.target.value })} inputProps={{ maxLength: 40 }} />
            <TextField fullWidth margin="none" label="Button link (optional)" sx={GREEN_FOCUS} placeholder="/minutes or https://..." value={form.redirect_url} onChange={(e) => setForm({ ...form, redirect_url: e.target.value })} />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mt: 2 }}>
            <TextField fullWidth select margin="none" label="Status" value={form.status} sx={GREEN_FOCUS} SelectProps={{ MenuProps: GREEN_MENU_PROPS }} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <MenuItem value="active">Active</MenuItem><MenuItem value="inactive">Inactive</MenuItem>
            </TextField>
            <TextField fullWidth margin="none" type="number" label="Order (1 = first)" sx={GREEN_FOCUS} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} inputProps={{ min: 0, max: 999 }} />
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 2, mb: 1 }}>Banner image {editing ? '(leave empty to keep the current one)' : '*'}</Typography>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickFile} />
          <Box onClick={() => { if (!form.location) { setImgError('Select a location first.'); return; } fileRef.current?.click(); }}
            sx={{ height: 150, border: '2px dashed', borderColor: imgError ? 'error.main' : 'divider', borderRadius: 2, display: 'grid', placeItems: 'center',
              cursor: form.location ? 'pointer' : 'not-allowed', overflow: 'hidden', bgcolor: 'action.hover', '&:hover': { borderColor: imgError ? 'error.main' : QUICK.main } }}>
            {preview ? <img src={preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <Stack alignItems="center"><ImageOutlinedIcon color="action" /><Typography variant="caption" color="text.secondary">{form.location ? 'Click to upload image' : 'Select a location first'}</Typography></Stack>}
          </Box>
          {rule && <Typography variant="caption" color="text.secondary" display="block" mt={1}><strong>Required:</strong> {rule.w}×{rule.h}px or the same shape but bigger. PNG, JPG or WEBP, max {MAX_MB} MB.</Typography>}
          {imgError && <Typography variant="caption" color="error" display="block" mt={0.5} fontWeight={600}>{imgError}</Typography>}
          {preview && <Button size="small" color="error" sx={{ textTransform: 'none' }} onClick={() => { setFile(null); setPreview(editing && !file ? '' : (editing ? imgUrl(editing.image) : '')); setImgError(''); }}>{file ? 'Undo new image' : 'Remove image'}</Button>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)} sx={GREEN_TEXT_BTN}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving} sx={primaryBtnSx}>{saving ? 'Saving…' : editing ? 'Update banner' : 'Create banner'}</Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
};

export default QuickCMS;
