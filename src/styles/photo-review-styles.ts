import { Theme } from '@mui/material';
import { SystemStyleObject } from '@mui/system';
import { vault, vaultMedia, vaultRadii } from './design-tokens';

// /reviewphotos. Page chrome, buttons and messages come from signing-reports-styles so
// the admin review pages match.

const focusRing = {
  '&:focus-visible': { outline: `2px solid ${vault.accent}`, outlineOffset: 2 },
};

export const photoReviewStyles: Record<string, SystemStyleObject<Theme>> = {
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '16px',
  },
  position: {
    margin: 0,
    fontSize: 14,
    color: vault.muted,
    '& strong': { color: vault.fg },
  },
  navButtons: {
    display: 'flex',
    gap: '8px',
  },
  notice: {
    marginBottom: '16px',
    padding: '12px 16px',
    borderRadius: vaultRadii.input,
    fontSize: 14,
    lineHeight: 1.5,
  },
  noticeOk: { backgroundColor: vault.okBg, border: `1px solid ${vault.ok}`, color: vault.fg },
  noticeWarn: { backgroundColor: vault.warnBg, border: `1px solid ${vault.warn}`, color: vault.fg },

  card: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)',
    gap: '24px',
    padding: '20px',
    borderRadius: vaultRadii.panel,
    backgroundColor: vault.surface,
    border: `1px solid ${vault.line}`,
    [vaultMedia.tablet]: { gridTemplateColumns: '1fr' },
    [vaultMedia.mobile]: { padding: '14px', gap: '16px' },
  },
  imageWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  image: {
    display: 'grid',
    placeItems: 'center',
    minHeight: 320,
    maxHeight: '70vh',
    overflow: 'hidden',
    borderRadius: vaultRadii.card,
    backgroundColor: vault.chip,
    color: vault.faint,
    fontSize: 13,
    '& img': { display: 'block', maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' },
  },
  details: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    minWidth: 0,
  },
  cardName: {
    margin: 0,
    fontSize: 26,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: vault.fg,
    outline: 'none',
    overflowWrap: 'anywhere',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '130px minmax(0, 1fr)',
    gap: '8px 12px',
    margin: 0,
    fontSize: 14,
    '& dt': { color: vault.muted },
    '& dd': { margin: 0, color: vault.fg, overflowWrap: 'anywhere' },
    [vaultMedia.mobile]: { gridTemplateColumns: '1fr', '& dd': { marginBottom: '6px' } },
  },
  muted: { color: vault.faint },

  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
    [vaultMedia.mobile]: { '& > *': { flex: 1 } },
  },
  declineButton: {
    color: vault.danger,
    borderColor: vault.danger,
  },
  reasons: {
    margin: 0,
    padding: '14px 16px',
    border: `1px solid ${vault.lineStrong}`,
    borderRadius: vaultRadii.card,
    '& legend': { padding: '0 6px', fontSize: 14, fontWeight: 600, color: vault.fg },
  },
  reasonHint: {
    margin: '0 0 10px',
    fontSize: 13,
    color: vault.muted,
  },
  reasonOption: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '10px',
    padding: '6px 0',
    fontSize: 14,
    color: vault.fg,
    cursor: 'pointer',
    '& input': { marginTop: '3px', accentColor: vault.accent, width: 16, height: 16, flex: 'none' },
    '& small': { display: 'block', color: vault.muted, fontSize: 12.5, marginTop: '2px' },
  },
  fullSizeButton: {
    alignSelf: 'flex-start',
    ...focusRing,
  },
  dialogPaper: {
    backgroundColor: vault.surface,
    color: vault.fg,
    backgroundImage: 'none',
  },
  dialogBody: {
    padding: '0 16px 16px',
    overflow: 'auto',
    '& img': { display: 'block', maxWidth: 'none' },
  },
  dialogHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '12px 16px',
    fontSize: 15,
    fontWeight: 600,
  },
};
