import {
  IconAlarm, IconAmbulance, IconBarbell, IconBeach, IconBed, IconBook, IconBriefcase, IconBuildingFactory2,
  IconBuildingStore, IconBus, IconCashRegister, IconClock, IconCoffee, IconDeviceLaptop, IconFiretruck, IconForklift,
  IconHeadset, IconHeart, IconHelmet, IconHome, IconLuggage, IconMoon, IconMoonStars, IconMountain, IconPlane,
  IconPlant2, IconSchool, IconShield, IconStar, IconStethoscope, IconSunHigh, IconSunrise, IconSunset2, IconTool,
  IconToolsKitchen2, IconTruck, IconUmbrella, IconUsers, type Icon,
} from '@tabler/icons-react';

import type { ShiftColor, ShiftIcon } from '@/domain/types';

export const ICONS: Record<ShiftIcon, { component: Icon; label: string }> = {
  sun: { component: IconSunHigh, label: 'Sol' },
  sunrise: { component: IconSunrise, label: 'Amanecer' },
  sunset: { component: IconSunset2, label: 'Atardecer' },
  moon: { component: IconMoon, label: 'Luna' },
  nightSky: { component: IconMoonStars, label: 'Luna y estrellas' },
  clock: { component: IconClock, label: 'Reloj' },
  alarm: { component: IconAlarm, label: 'Despertador' },
  star: { component: IconStar, label: 'Estrella' },
  briefcase: { component: IconBriefcase, label: 'Maletín' },
  factory: { component: IconBuildingFactory2, label: 'Fábrica' },
  helmet: { component: IconHelmet, label: 'Casco' },
  tool: { component: IconTool, label: 'Herramienta' },
  forklift: { component: IconForklift, label: 'Montacargas' },
  truck: { component: IconTruck, label: 'Camión' },
  bus: { component: IconBus, label: 'Bus' },
  shield: { component: IconShield, label: 'Seguridad' },
  medical: { component: IconAmbulance, label: 'Ambulancia' },
  stethoscope: { component: IconStethoscope, label: 'Estetoscopio' },
  fire: { component: IconFiretruck, label: 'Bomberos' },
  headset: { component: IconHeadset, label: 'Auriculares' },
  computer: { component: IconDeviceLaptop, label: 'Computador' },
  store: { component: IconBuildingStore, label: 'Tienda' },
  cashier: { component: IconCashRegister, label: 'Caja' },
  kitchen: { component: IconToolsKitchen2, label: 'Cocina' },
  school: { component: IconSchool, label: 'Estudio' },
  field: { component: IconPlant2, label: 'Campo' },
  home: { component: IconHome, label: 'Casa' },
  bed: { component: IconBed, label: 'Cama' },
  coffee: { component: IconCoffee, label: 'Café' },
  book: { component: IconBook, label: 'Libro' },
  gym: { component: IconBarbell, label: 'Ejercicio' },
  family: { component: IconUsers, label: 'Familia' },
  heart: { component: IconHeart, label: 'Corazón' },
  umbrella: { component: IconUmbrella, label: 'Sombrilla' },
  beach: { component: IconBeach, label: 'Playa' },
  mountain: { component: IconMountain, label: 'Montaña' },
  plane: { component: IconPlane, label: 'Avión' },
  luggage: { component: IconLuggage, label: 'Maleta' },
};

export type IconGroup = 'time' | 'work' | 'rest';

export const ICON_GROUPS: Record<IconGroup, readonly ShiftIcon[]> = {
  time: ['sun', 'sunrise', 'sunset', 'moon', 'nightSky', 'clock', 'alarm', 'star'],
  work: [
    'briefcase', 'factory', 'helmet', 'tool', 'forklift', 'truck', 'bus', 'shield', 'medical', 'stethoscope', 'fire',
    'headset', 'computer', 'store', 'cashier', 'kitchen', 'school', 'field',
  ],
  rest: ['home', 'bed', 'coffee', 'book', 'gym', 'family', 'heart', 'umbrella', 'beach', 'mountain', 'plane', 'luggage'],
};

export function iconGroupOf(icon: ShiftIcon): IconGroup {
  if (ICON_GROUPS.time.includes(icon)) return 'time';
  return ICON_GROUPS.work.includes(icon) ? 'work' : 'rest';
}

export const COLOR_NAMES: Record<ShiftColor, string> = {
  amber: 'Ámbar',
  orange: 'Naranja',
  coral: 'Coral',
  red: 'Rojo',
  rose: 'Rosa',
  plum: 'Ciruela',
  violet: 'Lavanda',
  indigo: 'Índigo',
  blue: 'Azul',
  sky: 'Cielo',
  teal: 'Turquesa',
  green: 'Verde',
  olive: 'Oliva',
  brown: 'Marrón',
  stone: 'Piedra',
};

/** Colors that are easy to mix up in a small calendar cell. */
const COLOR_FAMILIES: ShiftColor[][] = [
  ['amber', 'orange'],
  ['orange', 'coral'],
  ['coral', 'rose'],
  ['red', 'brown'],
  ['plum', 'red'],
  ['indigo', 'blue'],
  ['violet', 'sky'],
  ['olive', 'green'],
  ['olive', 'amber'],
];

export function colorsLookAlike(a: ShiftColor, b: ShiftColor): boolean {
  return a === b || COLOR_FAMILIES.some((family) => family.includes(a) && family.includes(b));
}
