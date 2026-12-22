import type { Icon, IconWeight } from '@phosphor-icons/react';

export {
  ArrowClockwise, ArrowRight, ArrowUpRight, Camera, CaretDown, CaretLeft, CaretRight, ChartBar, CheckCircle, Check, Clock, ClockCounterClockwise,
  CloudArrowUp, CloudCheck, CloudSlash, CrownSimple, DeviceMobile, DotsThreeVertical, Export, FilePdf, GenderFemale, GenderMale, GoogleLogo,
  Horse, Lightning, MagnifyingGlass, MapPin, Minus, PencilSimple, Plus, PlusCircle, Printer, Scroll, ShareFat, SignOut, Sparkle,
  SpinnerGap, Stamp, Trash, UserCircle, Warning, WarningCircle, WifiSlash, X, Image as ImageIcon, TreeStructure,
  ArrowCounterClockwise, DotsThreeCircle, Handshake, HeartBreak, Knife, Translate, Moon, Sun, Funnel, CalendarBlank,
} from '@phosphor-icons/react';

/** One place that fixes the icon contract: decorative, aligned, one family. */
export function Ic({ i: I, size = 24, w = 'regular', className = '' }: { i: Icon; size?: number; w?: IconWeight; className?: string }) {
  return <I className={`ic ${className}`.trim()} size={size} weight={w} aria-hidden="true" />;
}
