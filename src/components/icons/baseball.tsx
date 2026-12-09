// Íconos de béisbol en SVG propio (lucide no los incluye).
// Misma API que lucide: tamaño 24, trazo con currentColor, aceptan className.
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };

function Icon({ size = 24, children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function BaseballIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M6.3 4.3c1.9 2 2.9 4.7 2.9 7.7s-1 5.7-2.9 7.7" />
      <path d="M17.7 4.3c-1.9 2-2.9 4.7-2.9 7.7s1 5.7 2.9 7.7" />
    </Icon>
  );
}

export function BatIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5.2 17.4 16.6 6c1.4-1.4 2.6-2.5 3.3-2.6a1.5 1.5 0 0 1 .7.7c-.1.7-1.2 1.9-2.6 3.3L6.6 18.8Z" />
      <path d="m3.5 18.6 1.9 1.9" />
    </Icon>
  );
}

export function GloveIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 21c-2.4-.8-4-3-4-6V9a1.5 1.5 0 0 1 3 0V5.5a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v1.5a1.5 1.5 0 0 1 3 0V11l1.4-1.4a1.6 1.6 0 0 1 2.3 2.3L16.5 16c-1.2 3-3.4 5-6.5 5Z" />
      <path d="M7 14h6" />
    </Icon>
  );
}

export function HelmetIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 15a8 8 0 0 1 16 0" />
      <path d="M14 15h8" />
      <path d="M4 15v1a4 4 0 0 0 4 4h2a4 4 0 0 0 4-4v-1" />
      <circle cx="9" cy="16" r="1" />
    </Icon>
  );
}

export function HomePlateIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 4h14v8l-7 8-7-8Z" />
    </Icon>
  );
}

export function DiamondIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3 21 12 12 21 3 12Z" />
      <circle cx="12" cy="12" r="1.2" />
    </Icon>
  );
}
