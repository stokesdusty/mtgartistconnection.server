import { Theme } from '@mui/material';
import { SystemStyleObject } from '@mui/system';
import { vault, vaultEffects, vaultLayout, vaultMedia, vaultRadii } from './design-tokens';

// The add/edit photo page and the "Your photos" section on Your collection. Page chrome, panels,
// inputs and the primary button come from settings-styles so they match Settings.

const focusRing = {
  '&:focus-visible': { outline: `2px solid ${vault.accent}`, outlineOffset: 2 },
};

export const photoStatusTone: Record<string, SystemStyleObject<Theme>> = {
  private: { backgroundColor: vault.chipStrong, color: vault.muted },
  pending: { backgroundColor: vault.warnBg, color: vault.warn },
  approved: { backgroundColor: vault.okBg, color: vault.ok },
  rejected: { backgroundColor: vault.dangerBg, color: vault.danger },
};

// Autocomplete popups render outside the form, so they get their colours here.
export const pickerPaper: SystemStyleObject<Theme> = {
  backgroundColor: vault.surface,
  color: vault.fg,
  border: `1px solid ${vault.lineStrong}`,
  '& .MuiAutocomplete-option.Mui-focused, & .MuiAutocomplete-option[aria-selected="true"]': { backgroundColor: vault.chipStrong },
  '& .MuiAutocomplete-noOptions, & .MuiAutocomplete-loading': { color: vault.muted },
};

export const collectionPhotoStyles: Record<string, SystemStyleObject<Theme>> = {
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '20px',
    color: vault.muted,
    fontSize: 14,
    textDecoration: 'none',
    borderRadius: vaultRadii.input,
    '&:hover': { color: vault.fg },
    ...focusRing,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  fieldLabel: {
    display: 'block',
    marginBottom: '8px',
    fontSize: 14,
    fontWeight: 600,
    color: vault.fg,
  },
  hint: {
    margin: '8px 0 0',
    fontSize: 13,
    lineHeight: 1.5,
    color: vault.muted,
  },

  // ─── Photo picker ──────────────────────────────────────────────────────────
  picker: {
    display: 'grid',
    gridTemplateColumns: '200px minmax(0, 1fr)',
    alignItems: 'center',
    gap: '20px',
    [vaultMedia.mobile]: { gridTemplateColumns: '1fr', gap: '14px' },
  },
  preview: {
    display: 'grid',
    placeItems: 'center',
    width: '100%',
    aspectRatio: '5 / 7',
    overflow: 'hidden',
    borderRadius: vaultRadii.card,
    border: `1px dashed ${vault.lineStrong}`,
    backgroundColor: vault.chip,
    color: vault.faint,
    [vaultMedia.mobile]: { maxWidth: 240, mx: 'auto' },
    '& img': { width: '100%', height: '100%', objectFit: 'contain', display: 'block' },
  },
  pickerActions: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '8px',
    [vaultMedia.mobile]: { alignItems: 'stretch' },
  },

  // ─── Card picker ───────────────────────────────────────────────────────────
  printingRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    marginTop: '14px',
  },
  printingThumb: {
    flex: 'none',
    width: 64,
    aspectRatio: '488 / 680',
    borderRadius: '4px',
    objectFit: 'cover',
    backgroundColor: vault.chip,
  },
  artistLine: {
    margin: 0,
    fontSize: 14,
    color: vault.muted,
    '& strong': { color: vault.fg, fontWeight: 600 },
  },
  chips: {
    '& .MuiChip-root': {
      backgroundColor: vault.chipStrong,
      color: vault.fg,
      '& .MuiChip-deleteIcon': { color: vault.muted, '&:hover': { color: vault.fg } },
    },
  },
  select: {
    '& .MuiNativeSelect-select, & select': { color: vault.fg, backgroundColor: vault.bg },
    '& option': { color: vault.fg, backgroundColor: vault.surface },
    '& .MuiNativeSelect-icon': { color: vault.muted },
  },

  // ─── Notices and buttons ───────────────────────────────────────────────────
  notice: {
    padding: '12px 16px',
    borderRadius: vaultRadii.input,
    border: `1px solid ${vault.warn}`,
    backgroundColor: vault.warnBg,
    color: vault.fg,
    fontSize: 14,
    lineHeight: 1.5,
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '12px',
    [vaultMedia.mobile]: { flexDirection: 'column', alignItems: 'stretch' },
  },
  secondaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    minHeight: 42,
    padding: '0 18px',
    border: `1px solid ${vault.lineStrong}`,
    borderRadius: '9px',
    backgroundColor: 'transparent',
    color: vault.fg,
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    textDecoration: 'none',
    cursor: 'pointer',
    transition: `background-color ${vaultEffects.transition}`,
    '&:hover': { backgroundColor: vault.chip },
    '&:disabled': { opacity: 0.5, cursor: 'default' },
    ...focusRing,
  },
  dangerButton: {
    color: vault.danger,
  },

  // ─── Saved ─────────────────────────────────────────────────────────────────
  savedTitle: {
    margin: '0 0 8px',
    fontSize: 24,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: vault.fg,
  },
  savedText: {
    margin: '0 0 20px',
    fontSize: 15,
    lineHeight: 1.5,
    color: vault.muted,
  },

  // ─── Your photos (on Your collection) ───────────────────────────────────────────
  section: {
    marginTop: '56px',
    [vaultMedia.mobile]: { marginTop: '40px' },
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '16px',
    marginBottom: '16px',
    [vaultMedia.mobile]: { flexDirection: 'column', alignItems: 'stretch' },
  },
  sectionTitle: {
    margin: 0,
    fontSize: 28,
    fontWeight: 600,
    letterSpacing: '-0.025em',
    color: vault.fg,
  },
  sectionIntro: {
    margin: '0 0 20px',
    fontSize: 14,
    color: vault.muted,
  },
  addButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    minHeight: 42,
    padding: '0 18px',
    borderRadius: '9px',
    backgroundColor: vault.accent,
    color: vault.onAccent,
    fontSize: 14,
    fontWeight: 600,
    textDecoration: 'none',
    '&:hover': { boxShadow: `0 0 0 4px ${vault.glow}` },
    ...focusRing,
  },
  grid: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: '16px',
    [vaultMedia.mobile]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' },
  },
  tile: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    borderRadius: vaultRadii.card,
    backgroundColor: vault.surface,
    border: `1px solid ${vault.line}`,
  },
  tileImage: {
    display: 'grid',
    placeItems: 'center',
    aspectRatio: '5 / 7',
    backgroundColor: vault.chip,
    color: vault.faint,
    fontSize: 13,
    textAlign: 'center',
    padding: 0,
    '& img': { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  },
  tileBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '12px 14px 14px',
    flex: 1,
    [vaultMedia.mobile]: { padding: '10px' },
  },
  tileName: {
    margin: 0,
    fontSize: 15,
    fontWeight: 600,
    color: vault.fg,
    overflowWrap: 'anywhere',
  },
  tileMeta: {
    margin: 0,
    fontSize: 13,
    color: vault.muted,
  },
  badge: {
    alignSelf: 'flex-start',
    padding: '3px 9px',
    borderRadius: vaultRadii.pill,
    fontSize: 12,
    fontWeight: 600,
  },
  reason: {
    margin: 0,
    fontSize: 13,
    lineHeight: 1.45,
    color: vault.fg,
    '& strong': { fontWeight: 600 },
  },
  tileActions: {
    display: 'flex',
    gap: '8px',
    marginTop: 'auto',
    paddingTop: '8px',
    '& > *': { flex: 1, minHeight: vaultLayout.tapTarget, padding: '0 10px', fontSize: 13 },
  },
};
