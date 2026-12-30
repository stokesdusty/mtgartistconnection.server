import { Theme } from '@mui/material';
import { SystemStyleObject } from '@mui/system';
import { vault, vaultEffects, vaultLayout, vaultMedia, vaultRadii } from './design-tokens';

// /notifications. The page background, title and intro come from public-collection-styles.

export const notificationStyles: Record<string, SystemStyleObject<Theme>> = {
  inner: {
    maxWidth: 720,
    mx: 'auto',
    padding: `64px ${vaultLayout.gutter} 72px`,
    [vaultMedia.mobile]: { padding: `40px ${vaultLayout.gutterMobile} 48px` },
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '12px 14px',
    borderRadius: vaultRadii.card,
    border: `1px solid ${vault.line}`,
    backgroundColor: vault.surface,
    color: vault.fg,
    textDecoration: 'none',
    transition: `background-color ${vaultEffects.transition}, border-color ${vaultEffects.transition}`,
    '&:hover': { borderColor: vault.lineStrong, backgroundColor: vault.chip },
    '&:focus-visible': { outline: `2px solid ${vault.accent}`, outlineOffset: 2 },
  },
  itemNew: {
    borderColor: vault.accent,
    backgroundColor: vault.glow,
    '&:hover': { backgroundColor: vault.glowStrong, borderColor: vault.accent },
  },
  icon: {
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    borderRadius: '50%',
    backgroundColor: vault.chipStrong,
    color: vault.muted,
  },
  iconNew: {
    color: vault.accentText,
  },
  text: {
    display: 'block',
    fontSize: 15,
    lineHeight: 1.4,
    overflowWrap: 'anywhere',
  },
  time: {
    display: 'block',
    marginTop: '2px',
    fontSize: 12,
    color: vault.faint,
  },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
  },
};
