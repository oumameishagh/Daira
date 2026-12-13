import type * as React from 'react';

export type Dir = 'ltr' | 'rtl';
export type MemberStatus = 'focus' | 'break' | 'left' | 'offline' | 'idle';
export type IconName =
  | 'home' | 'chart-donut' | 'settings' | 'book' | 'cup' | 'moon' | 'device-mobile-off' | 'share'
  | 'arrow-left' | 'arrow-right' | 'arrow-back' | 'dots-vertical' | 'minus' | 'plus' | 'copy' | 'check';

/** Tabler outline icon in currentColor. `arrow-back` points to inline-start (flips in RTL). */
export interface IconProps { name: IconName; size?: number; strokeWidth?: number; title?: string; className?: string }
export declare function Icon(props: IconProps): React.ReactElement;

/** 48px pill button. One `primary` per screen. */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'text';
  /** `sm` is the landing header button: 15px, padding 10px 18px. */
  size?: 'md' | 'sm';
  block?: boolean;
  icon?: IconName;
}
export declare function Button(props: ButtonProps): React.ReactElement;

/** "−  value  +" with 44px round buttons and a mono value. Controlled or uncontrolled. */
export interface StepperProps {
  value?: number; defaultValue?: number; onChange?: (value: number) => void;
  min?: number; max?: number; step?: number;
  unit?: string; format?: (value: number) => string;
  /** Accessible name of the group, e.g. «ساعات النوم الليلة الماضية». */
  label?: string; decreaseLabel?: string; increaseLabel?: string; className?: string;
}
export declare function Stepper(props: StepperProps): React.ReactElement;

/** Pill segmented choice: 25/5 · 50/10, ع · FR · EN, create · join. */
export interface SegmentedControlProps {
  options: { value: string; label: string; lang?: string }[];
  value?: string; defaultValue?: string; onChange?: (value: string) => void;
  label?: string; block?: boolean; className?: string;
}
export declare function SegmentedControl(props: SegmentedControlProps): React.ReactElement;

/** Four code boxes (IBM Plex Mono 28px), auto-uppercase, paste fills all, always LTR. */
export interface CodeInputProps {
  length?: number; value?: string; defaultValue?: string; onChange?: (code: string) => void;
  /** One sentence, e.g. «لا توجد دائرة بهذا الرمز. تحقق منه وحاول مجددًا.» */
  error?: string; label?: string; autoFocus?: boolean; className?: string;
}
export declare function CodeInput(props: CodeInputProps): React.ReactElement;

/** 48px text input with label and a one-sentence error after a grey dot. */
export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> { label?: string; error?: string }
export declare function TextField(props: TextFieldProps): React.ReactElement;

/** Settings row with a switch (e.g. "Pause motion"). The whole row is the 48px target. */
export interface SwitchProps { label: React.ReactNode; checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; className?: string }
export declare function Switch(props: SwitchProps): React.ReactElement;

/** #FFFDF8 card, radius 16, hairline border, no shadow. Becomes a button when given onClick. */
export interface CardProps extends React.HTMLAttributes<HTMLElement> { as?: keyof JSX.IntrinsicElements }
export declare function Card(props: CardProps): React.ReactElement;

/** Bottom sheet over an ink-20 scrim (or `inline` for static layouts). Escape and scrim tap call onClose. */
export interface BottomSheetProps { open?: boolean; title?: React.ReactNode; onClose?: () => void; inline?: boolean; children?: React.ReactNode; className?: string }
export declare function BottomSheet(props: BottomSheetProps): React.ReactElement | null;

/** Card-style toast with a 10px status dot. Place inside `.dr-toast-region`; remove after 3 s. */
export interface ToastProps { status?: MemberStatus; children?: React.ReactNode; className?: string }
export declare function Toast(props: ToastProps): React.ReactElement;

/** Small pill: `primary` for «رقم قياسي شخصي جديد», `neutral` for «بيانات تجريبية». */
export interface ChipProps { tone?: 'primary' | 'neutral'; icon?: IconName; children?: React.ReactNode; className?: string }
export declare function Chip(props: ChipProps): React.ReactElement;

/** A circle code in mono (K7M2). With onShare it becomes a share button with the share icon. */
export interface CodeChipProps { code: string; onShare?: () => void; shareLabel?: string; className?: string }
export declare function CodeChip(props: CodeChipProps): React.ReactElement;

/** Live state of a circle: active → teal dot + primary text ("3 studying now"); otherwise muted ("idle"). */
export interface LiveBadgeProps { active?: boolean; children?: React.ReactNode; className?: string }
export declare function LiveBadge(props: LiveBadgeProps): React.ReactElement;

/** Thin teal bar with "8/10" in mono; fills from inline-start. */
export interface ProgressBarProps { value: number; max: number; label?: string; showValue?: boolean; className?: string; 'aria-label'?: string }
export declare function ProgressBar(props: ProgressBarProps): React.ReactElement;

/** A person's initial in a circle (36px next to the greeting). */
export interface AvatarProps { initial: string; name?: string; size?: number; className?: string }
export declare function Avatar(props: AvatarProps): React.ReactElement;

/** 24 dots around an initial, coloured by status. Pulses once when it comes back from `left`. */
export interface MemberClusterProps { initial: string; status?: MemberStatus; size?: number; label?: string; className?: string }
export declare function MemberCluster(props: MemberClusterProps): React.ReactElement;

/** The dot ring: session timer (one dot per 10 s) or a circle's idle ring, with member clusters around it. */
export interface DotRingProps {
  /** Box size in px (ring + clusters). Default 340. */
  size?: number;
  /** 300 for 50 min, 150 for 25 min, 300 idle. */
  dots?: number;
  /** 0..1 of the current phase elapsed. */
  progress?: number;
  phase?: 'focus' | 'break' | 'idle';
  members?: { id?: string; initial: string; status?: MemberStatus; label?: string }[];
  memberSize?: number;
  dir?: Dir;
  /** Centre content, e.g. <bdi className="dr-timer">38:12</bdi><span className="dr-phase-label">تركيز</span> */
  children?: React.ReactNode;
  className?: string;
}
export declare function DotRing(props: DotRingProps): React.ReactElement;

/** Four-arc balance wheel (study, breaks, sleep, phone-free) with an optional icon legend. */
export interface MiniWheelProps {
  values: { study?: number; breaks?: number; sleep?: number; phoneFree?: number };
  /** 160 for the mini wheel, 400 for the week wheel. */
  dots?: number; rows?: number; size?: number; dir?: Dir;
  labels?: { study: string; breaks: string; sleep: string; phoneFree: string };
  details?: { study?: string; breaks?: string; sleep?: string; phoneFree?: string };
  label?: string; children?: React.ReactNode; className?: string;
}
export declare function MiniWheel(props: MiniWheelProps): React.ReactElement;

/** Seven day dots: full = 4/4, half = 2–3, empty ring = 0–1, null = a day still to come. */
export interface StreakDotsProps { days: (number | null)[]; labels?: string[]; label?: string; className?: string }
export declare function StreakDots(props: StreakDotsProps): React.ReactElement;

/** 60 dots slowly turning. */
export interface LoaderProps { size?: number; label?: string; className?: string }
export declare function Loader(props: LoaderProps): React.ReactElement;

/** Home · My week · Settings. 64px + safe area, wood hairline on top, active tab in primary. */
export interface TabBarProps {
  items?: { key: string; label: string; icon: IconName; href?: string }[];
  active?: string; onChange?: (key: string) => void; fixed?: boolean; label?: string; className?: string;
}
export declare function TabBar(props: TabBarProps): React.ReactElement;

declare global {
  interface Window {
    Daira: {
      Button: typeof Button; Stepper: typeof Stepper; SegmentedControl: typeof SegmentedControl; CodeInput: typeof CodeInput;
      TextField: typeof TextField; Switch: typeof Switch; Card: typeof Card; BottomSheet: typeof BottomSheet; Toast: typeof Toast;
      Chip: typeof Chip; CodeChip: typeof CodeChip; LiveBadge: typeof LiveBadge; ProgressBar: typeof ProgressBar; Avatar: typeof Avatar;
      DotRing: typeof DotRing; MemberCluster: typeof MemberCluster; MiniWheel: typeof MiniWheel; StreakDots: typeof StreakDots;
      Loader: typeof Loader; TabBar: typeof TabBar; Icon: typeof Icon;
    };
  }
}
