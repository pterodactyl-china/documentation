// The Pterodactyl-China lockup: the mark in red and the wordmark in the text
// colour (white on the dark ground, ink in light mode), with "China" in the
// same red. One SVG for every site, so the lockup cannot drift apart.
import type { SVGProps } from 'react';

export function Lockup(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="1112 4678.52 770 122.96" role="img" aria-label="Pterodactyl-China" {...props}>
      <path fill="#e5484d" d="M 1153.300781 4732.21875 C 1153.179688 4734.238281 1151.378906 4735.730469 1149.371094 4735.480469 L 1146.621094 4735.128906 L 1153.441406 4729.921875 Z M 1237.460938 4684.519531 L 1192.5 4705.878906 L 1175.949219 4744.699219 L 1168.179688 4741.171875 L 1180.960938 4711.328125 L 1150.378906 4725.78125 L 1115 4754.519531 L 1152.21875 4744.488281 L 1160.941406 4771.191406 L 1228.769531 4795.480469 L 1198.730469 4768.601562 Z M 1237.460938 4684.519531" />
      <text
        x="1258"
        y="4762"
        fill="currentColor"
        fontFamily="var(--kit-font-sans), ui-sans-serif, system-ui, sans-serif"
        fontSize="64"
        fontWeight="600"
        letterSpacing="0.5"
      >
        Pterodactyl<tspan fill="#e5484d">-China</tspan>
      </text>
    </svg>
  );
}

/** The mark alone, in the text colour unless a fill is given. */
export function Mark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="1112 4681 128 118" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M 1153.300781 4732.21875 C 1153.179688 4734.238281 1151.378906 4735.730469 1149.371094 4735.480469 L 1146.621094 4735.128906 L 1153.441406 4729.921875 Z M 1237.460938 4684.519531 L 1192.5 4705.878906 L 1175.949219 4744.699219 L 1168.179688 4741.171875 L 1180.960938 4711.328125 L 1150.378906 4725.78125 L 1115 4754.519531 L 1152.21875 4744.488281 L 1160.941406 4771.191406 L 1228.769531 4795.480469 L 1198.730469 4768.601562 Z M 1237.460938 4684.519531" />
    </svg>
  );
}
