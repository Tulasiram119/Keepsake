export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  secondary: string;
  secondarySoft: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  text: string;
  textSecondary: string;
  border: string;
  shadow: string;
}

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#F7F3EE',
    surface: '#FFFFFF',
    surfaceAlt: '#F2ECE4',
    primary: '#D2573F',
    primarySoft: '#FBE7E0',
    onPrimary: '#FFFFFF',
    secondary: '#DE9A3E',
    secondarySoft: '#FBF0DE',
    accent: '#CF6A83',
    accentSoft: '#FBE6EB',
    success: '#4E8A5B',
    successSoft: '#E3F0E4',
    warning: '#C0602B',
    warningSoft: '#FCEADD',
    text: '#2A211D',
    textSecondary: '#7D6F66',
    border: '#ECE4DA',
    shadow: '#5A3A28',
  },
  dark: {
    background: '#14110F',
    surface: '#1F1A17',
    surfaceAlt: '#2A2420',
    primary: '#EE8466',
    primarySoft: '#3D251D',
    onPrimary: '#1A1210',
    secondary: '#F0BC6E',
    secondarySoft: '#3A2E1F',
    accent: '#EC94A8',
    accentSoft: '#3F242A',
    success: '#8CC495',
    successSoft: '#1F3123',
    warning: '#F2A066',
    warningSoft: '#3F2A1C',
    text: '#F5EDE5',
    textSecondary: '#AE9F94',
    border: '#302925',
    shadow: '#000000',
  },
};
