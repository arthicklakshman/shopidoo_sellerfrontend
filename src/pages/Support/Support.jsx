import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { useDispatch } from 'react-redux';
import socket from "../../services/socket";
import EmptyState from '../../components/common/EmptyState/EmptyState';
import { sellerService } from '../../services/seller.service';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import { getErrorMessage } from '../../utils/getErrorMessage';
import { showToast } from '../../features/ui/uiSlice';

const INITIAL_FORM = {
  subject: '',
  category: '',
  description: '',
};

const CATEGORY_OPTIONS = [
  'Product Issues',
  'Payment Issues',
  'Order Issues',
  'Delivery Issues',
  'Inventory Issues',
  'Account Issues',
  'Technical Support',
];

// ── Same dropdown anchor config used in ProductForm.jsx / SellerCMS.jsx / Coupons.jsx ──
const menuPropsDownward = {
  anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
  transformOrigin: { vertical: 'top', horizontal: 'left' },
  disableScrollLock: true,
  slotProps: {
    paper: {
      style: { maxHeight: 300, marginTop: 4 },
      sx: {
        minWidth: '220px !important', width: 'max-content', maxWidth: 360,
        // Shopidoo green for hover / selected options
        '& .MuiMenuItem-root:hover': { bgcolor: 'rgba(15, 185, 177, 0.12)' },
        '& .MuiMenuItem-root.Mui-selected': { bgcolor: 'rgba(15, 185, 177, 0.18)', color: '#0B8457', fontWeight: 700 },
        '& .MuiMenuItem-root.Mui-selected:hover': { bgcolor: 'rgba(15, 185, 177, 0.26)' },
        '& .MuiMenuItem-root.Mui-focusVisible': { bgcolor: 'rgba(15, 185, 177, 0.12)' },
      },
    },
  },
};


// Shopidoo green for focused fields (border, arrow)
const GREEN_FIELDS_SX = {
  '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#0FB9B1' },
  '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0B8457' },
  '& .MuiInputLabel-root.Mui-focused': { color: '#0B8457' },
  '& .Mui-focused .MuiSelect-icon': { color: '#0FB9B1' },
};

const statusChipSx = {
  Open: { bgcolor: '#FFF4E5', color: '#B45309' },
  'In Progress': { bgcolor: '#E8F1FF', color: '#1D4ED8' },
  Resolved: { bgcolor: '#EAF7EE', color: '#15803D' },
};



const FALLBACK_SUMMARY = { open: 0, inProgress: 0, resolved: 0 };

const normalizeTicket = (ticket = {}) => ({
  id: ticket.id ?? ticket.display_id ?? `${ticket.subject || 'ticket'}-${ticket.created_at || 'new'}`,
  subject: ticket.subject || 'Untitled Ticket',
  status: ticket.status || 'Open',
  category: ticket.category || 'General',
  display_id: ticket.display_id || ticket.ticket_id || 'Ticket',
  description: typeof ticket.description === 'string' ? ticket.description : '',
  message_count: Number.isFinite(ticket.message_count) ? ticket.message_count : (ticket.reply ? 2 : 1),
  created_at: ticket.created_at || null,
  updated_at: ticket.updated_at || ticket.created_at || null,
  reply: typeof ticket.reply === 'string' ? ticket.reply : '',
  messages: Array.isArray(ticket.messages) ? ticket.messages : [],
});

const SummaryCard = ({ title, value, icon: Icon, tint }) => (
  <Card sx={{ borderRadius: 4, height: '100%' }}>
    <CardContent sx={{ p: { xs: 1.5, sm: 2, md: 3 }, '&:last-child': { pb: { xs: 1.5, sm: 2, md: 3 } }, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography color="text.secondary" sx={{ fontSize: { xs: '0.72rem', sm: '0.82rem', md: '0.875rem' }, fontWeight: 600, mb: { xs: 0.5, sm: 1 }, lineHeight: 1.2 }}>{title}</Typography>
          <Typography variant="h4" fontWeight={700} sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem', md: '1.75rem', lg: '2.125rem' }, lineHeight: 1.2 }}>{value}</Typography>
        </Box>
        <Box
          sx={{
            width: { xs: 38, sm: 50, md: 68 },
            height: { xs: 38, sm: 50, md: 68 },
            borderRadius: { xs: 2, md: 3 },
            display: 'grid',
            placeItems: 'center',
            bgcolor: tint.bg,
            color: tint.color,
            flexShrink: 0,
            '& svg': { fontSize: { xs: 20, sm: 24, md: 28 } },
          }}
        >
          <Icon />
        </Box>
      </Box>
    </CardContent>
  </Card>
);

const TicketCard = ({ ticket, onOpen }) => (
  <Card
    variant="outlined"
    onClick={() => onOpen(ticket)}
    sx={{
      borderRadius: 3,
      cursor: 'pointer',
      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      '&:hover': { transform: 'translateY(-2px)', boxShadow: 4 },
    }}
  >
    <CardContent sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
            <Typography variant="h6" fontWeight={700}>{ticket.subject}</Typography>
            <Chip label={ticket.status} size="small" sx={{ ...(statusChipSx[ticket.status] || statusChipSx.Open), fontWeight: 700 }} />
            
          </Stack>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
            <Typography color="text.secondary">{ticket.display_id}</Typography>
            <Typography color="text.secondary">•</Typography>
            <Typography color="text.secondary">{ticket.category}</Typography>
            <Typography color="text.secondary">•</Typography>
            <Typography color="text.secondary">{ticket.message_count} message{ticket.message_count > 1 ? 's' : ''}</Typography>
          </Stack>
          <Typography color="text.secondary" sx={{ mt: 1.5 }}>
            {ticket.description.length > 140 ? `${ticket.description.slice(0, 140)}...` : (ticket.description || 'No description provided.')}
          </Typography>
        </Box>
        <Box sx={{ minWidth: { md: 185 } }}>
          <Typography color="text.secondary" sx={{ textAlign: { xs: 'left', md: 'right' } }}>
            Created: {ticket.created_at ? formatDate(ticket.created_at) : 'N/A'}
          </Typography>
          <Typography color="text.secondary" sx={{ textAlign: { xs: 'left', md: 'right' } }}>
            Updated: {ticket.updated_at ? formatDate(ticket.updated_at) : 'N/A'}
          </Typography>

        </Box>
      </Box>
    </CardContent>
  </Card>
);

const Support = () => {
  const dispatch = useDispatch();
  const [tickets, setTickets] = useState([]);
  const [summary, setSummary] = useState(FALLBACK_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [ticketToDelete, setTicketToDelete] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingTicketId, setDeletingTicketId] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  const stats = useMemo(() => ([
    {
      title: 'Open Tickets',
      value: summary.open || 0,
      icon: AccessTimeOutlinedIcon,
      tint: { bg: '#FFF7ED', color: '#F59E0B' },
    },
    {
      title: 'In Progress',
      value: summary.inProgress || 0,
      icon: ChatBubbleOutlineRoundedIcon,
      tint: { bg: '#EFF6FF', color: '#3B82F6' },
    },
    {
      title: 'Resolved',
      value: summary.resolved || 0,
      icon: CheckCircleOutlineRoundedIcon,
      tint: { bg: '#ECFDF5', color: '#22C55E' },
    },
  ]), [summary]);

  const loadTickets = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const { data } = await sellerService.getSupportTickets();
      const normalizedTickets = Array.isArray(data?.data?.tickets)
        ? data.data.tickets.map(normalizeTicket)
        : [];
      setTickets(normalizedTickets);
      setSummary(data?.data?.summary || FALLBACK_SUMMARY);
    } catch (error) {
      setFetchError(getErrorMessage(error));
      setTickets([]);
      setSummary(FALLBACK_SUMMARY);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  useEffect(() => {
    const handleNewMessage = ({ ticketId, message }) => {
      setSelectedTicket((prev) =>
        prev && prev.id === ticketId
          ? { ...prev, messages: [...(prev.messages || []), message] }
          : prev
      );
      loadTickets();
    };

    socket.on('support_message', handleNewMessage);
    return () => socket.off('support_message', handleNewMessage);
  }, []);

  const handleFormChange = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setFormError('');
  };

  const handleCreateClose = () => {
    if (submitting) return;
    setCreateOpen(false);
    resetForm();
  };

  const handleSubmit = async () => {
    if (!form.subject.trim() || !form.category || !form.description.trim()) {
      setFormError('Please fill in all required ticket details.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const { data } = await sellerService.createSupportTicket({
        subject: form.subject.trim(),
        category: form.category,
        description: form.description.trim(),
      });

      const newTicket = normalizeTicket(data?.data);
      dispatch(showToast({ message: `Ticket ${newTicket.display_id} created successfully.`, severity: 'success' }));
      handleCreateClose();
      await loadTickets();
      setSelectedTicket(newTicket);
      setDetailsOpen(true);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedTicket) return;

    setSendingMessage(true);
    try {
      const { data } = await sellerService.addTicketMessage(selectedTicket.id, newMessage.trim());
      const updatedTicket = normalizeTicket(data?.data);
      setSelectedTicket(updatedTicket);
      setTickets((prev) => prev.map((t) => (t.id === updatedTicket.id ? updatedTicket : t)));
      setNewMessage('');
    } catch (error) {
      dispatch(showToast({ message: getErrorMessage(error), severity: 'error' }));
    } finally {
      setSendingMessage(false);
    }
  };

  const openDeleteDialog = (ticket) => {
    setTicketToDelete(ticket);
    setDeleteOpen(true);
  };

  const closeDeleteDialog = () => {
    if (deletingTicketId) return;
    setDeleteOpen(false);
    setTicketToDelete(null);
  };

  const handleDelete = async () => {
    if (!ticketToDelete?.id) return;

    setDeletingTicketId(ticketToDelete.id);
    try {
      await sellerService.deleteSupportTicket(ticketToDelete.id);
      setTickets((prev) => prev.filter((ticket) => ticket.id !== ticketToDelete.id));

      if (selectedTicket?.id === ticketToDelete.id) {
        setSelectedTicket(null);
        setDetailsOpen(false);
      }

      dispatch(showToast({
        message: `${ticketToDelete.display_id} deleted successfully.`,
        severity: 'success',
      }));

      setDeleteOpen(false);
      setTicketToDelete(null);
      await loadTickets();
    } catch (error) {
      dispatch(showToast({ message: getErrorMessage(error), severity: 'error' }));
    } finally {
      setDeletingTicketId(null);
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'space-between', gap: 2, mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>Support</Typography>
          <Typography color="text.secondary">Get help and manage support tickets</Typography>
        </Box>
        <Button
  variant="contained"
  startIcon={<AddIcon />}
  onClick={() => setCreateOpen(true)}
  sx={{
  background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
  color: '#000',
  '&:hover': {
    background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
    color: '#000',
  },
}}
>
  Raise Ticket
</Button>
      </Box>

      <Grid container spacing={{ xs: 1.5, sm: 2, md: 3 }} sx={{ mb: 4 }}>
        {loading
          ? Array.from({ length: 3 }).map((_, index) => (
            <Grid item xs={6} sm={6} md={4} key={index}>
              <Skeleton variant="rounded" height={148} sx={{ borderRadius: 4 }} />
            </Grid>
          ))
          : stats.map((stat) => (
            <Grid item xs={6} sm={6} md={4} key={stat.title}>
              <SummaryCard {...stat} />
            </Grid>
          ))}
      </Grid>

      <Card sx={{ borderRadius: 4 }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Typography variant="h5" fontWeight={700} sx={{ mb: 3 }}>My Tickets</Typography>

          {fetchError && <Alert severity="error" sx={{ mb: 2 }}>{fetchError}</Alert>}

          {loading ? (
            <Stack spacing={2}>
              {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} variant="rounded" height={138} />)}
            </Stack>
          ) : tickets.length === 0 ? (
            <EmptyState
              icon={ConfirmationNumberOutlinedIcon}
              title="No support tickets yet"
              description="Create your first support ticket and our team can follow up from there."
              actionLabel="Raise Ticket"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <Stack spacing={2}>
              {tickets.map((ticket) => (
               <TicketCard
  key={ticket.id}
  ticket={ticket}
  onOpen={(value) => {
    setSelectedTicket(value);
    setDetailsOpen(true);
  }}
/>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onClose={handleCreateClose} fullWidth maxWidth="sm" PaperProps={{ sx: GREEN_FIELDS_SX }}>
        <DialogTitle sx={{ px: 4, pt: 3, pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
            <Box>
              <Typography variant="h4" fontWeight={700}>Raise Support Ticket</Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                Describe your issue and our support team will assist you.
              </Typography>
            </Box>
            <IconButton onClick={handleCreateClose} disabled={submitting}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 4, pb: 2 }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Box>
              <Typography fontWeight={600} sx={{ mb: 1 }}>Subject</Typography>
              <TextField
                fullWidth
                placeholder="Brief description of your issue"
                value={form.subject}
                onChange={handleFormChange('subject')}
              />
            </Box>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography fontWeight={600} sx={{ mb: 1 }}>Category</Typography>
                <TextField
                  select
                  fullWidth
                  value={form.category}
                  onChange={handleFormChange('category')}
                  placeholder="Select category"
                  SelectProps={{
                    MenuProps: menuPropsDownward,
                    displayEmpty: true,
                    renderValue: (v) => (v ? v : <Box component="span" sx={{ color: 'text.disabled' }}>Select category</Box>),
                  }}
                >
                  {CATEGORY_OPTIONS.map((category) => (
                    <MenuItem key={category} value={category}>{category}</MenuItem>
                  ))}
                </TextField>
              </Grid>
             
            </Grid>

            <Box>
              <Typography fontWeight={600} sx={{ mb: 1 }}>Description</Typography>
              <TextField
                fullWidth
                multiline
                rows={5}
                placeholder="Provide detailed information about your issue"
                value={form.description}
                onChange={handleFormChange('description')}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 4, pb: 3 }}>
          <Button onClick={handleCreateClose} color="inherit" disabled={submitting}>Cancel</Button>
          <Button
  onClick={handleSubmit}
  variant="contained"
  disabled={submitting}
  sx={{
    background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
    color: '#000',
    '&:hover': {
      background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
      color: '#000',
    },
  }}
>
            {submitting ? 'Submitting...' : 'Submit Ticket'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: GREEN_FIELDS_SX }}>
        <DialogTitle sx={{ px: 3, pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
            <Box>
              <Typography variant="h5" fontWeight={700}>Ticket Details</Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {selectedTicket?.display_id}
              </Typography>
            </Box>
           <IconButton onClick={() => { setDetailsOpen(false); setNewMessage(''); }}>
              <CloseIcon />
            </IconButton> 
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 2 }}>
          {selectedTicket && (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip label={selectedTicket.status} sx={{ ...(statusChipSx[selectedTicket.status] || statusChipSx.Open), fontWeight: 700 }} />
                <Chip label={selectedTicket.category} variant="outlined" />
              </Stack>

              <Box>
                <Typography variant="subtitle2" color="text.secondary">Subject</Typography>
                <Typography variant="h6" fontWeight={700}>{selectedTicket.subject}</Typography>
              </Box>

              <Box>
                <Typography variant="subtitle2" color="text.secondary">Description</Typography>
                <Typography>{selectedTicket.description || 'No description provided.'}</Typography>
              </Box>

              <Box>
                <Typography variant="subtitle2" color="text.secondary">Created</Typography>
                <Typography>{selectedTicket.created_at ? formatDateTime(selectedTicket.created_at) : 'N/A'}</Typography>
              </Box>

            <Box>
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                  Conversation
                </Typography>
                <Stack
                  spacing={1.5}
                  sx={{ maxHeight: 260, overflowY: 'auto', p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}
                >
                  {(selectedTicket.messages || []).length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No replies yet. Admin will respond soon.
                    </Typography>
                  )}
                  {(selectedTicket.messages || []).map((m) => {
                    const isMine = m.sender_role === 'seller';
                    return (
                      <Box key={m.id} sx={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                        <Typography variant="caption" color="text.secondary">
                          {isMine ? 'You' : m.sender_name} • {formatDateTime(m.created_at)}
                        </Typography>
                        <Box
                          sx={{
                            bgcolor: isMine ? 'primary.main' : 'background.paper',
                            color: isMine ? 'primary.contrastText' : 'text.primary',
                            borderRadius: 2,
                            p: 1.25,
                            mt: 0.5,
                          }}
                        >
                          <Typography variant="body2">{m.message}</Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Stack>

             {selectedTicket.status === 'Resolved' ? (
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                    This ticket is resolved. Replies are closed.
                  </Typography>
                ) : (
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Type a reply..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      disabled={sendingMessage}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                    />
                    <Button
                      variant="contained"
                      onClick={handleSendMessage}
                      disabled={sendingMessage || !newMessage.trim()}
                      sx={{
                        background: 'linear-gradient(90deg, #0FB9B1 12%, #0B8457 88%)',
                        color: '#000',
                        textTransform: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {sendingMessage ? 'Sending...' : 'Send'}
                    </Button>
                  </Stack>
                )}
              </Box>  
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>

         <Button onClick={() => { setDetailsOpen(false); setNewMessage(''); }}>Close</Button> 
        </DialogActions>
      </Dialog>

      <Dialog open={deleteOpen} onClose={closeDeleteDialog} fullWidth maxWidth="xs">
        <DialogTitle>Delete Ticket</DialogTitle>
        <DialogContent>
          <Typography sx={{ mt: 1 }}>
            Are you sure you want to delete {ticketToDelete?.display_id || 'this ticket'}? This will also remove it from the admin support page.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={closeDeleteDialog} color="inherit" disabled={Boolean(deletingTicketId)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDelete}
            disabled={Boolean(deletingTicketId)}
          >
            {deletingTicketId ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Support;