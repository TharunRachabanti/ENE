/** Clean SVG silhouettes for the Garden No-Drawing alternative (Shadow Match). */
export function getShadowSilhouetteSvg(kind: string): string {
  switch (kind) {
    case "elephant_umbrella":
      return `<svg viewBox="0 0 180 140" width="180" height="140" aria-label="Mystery silhouette">
        <g fill="#2E2034">
          <ellipse cx="78" cy="88" rx="38" ry="26"/>
          <circle cx="50" cy="70" r="22"/>
          <ellipse cx="64" cy="64" rx="16" ry="22"/>
          <path d="M32 76 Q18 96 34 106 Q40 100 38 82 Z"/>
          <rect x="54" y="106" width="12" height="24" rx="4"/>
          <rect x="86" y="106" width="12" height="24" rx="4"/>
          <rect x="94" y="34" width="4" height="58"/>
          <path d="M58 38 Q96 4 134 38 Z"/>
        </g>
      </svg>`;
    case "cat_chef":
      return `<svg viewBox="0 0 180 140" width="180" height="140" aria-label="Mystery silhouette">
        <g fill="#2E2034">
          <ellipse cx="78" cy="96" rx="28" ry="24"/>
          <circle cx="78" cy="62" r="20"/>
          <polygon points="60,52 64,34 74,48"/>
          <polygon points="96,52 92,34 82,48"/>
          <ellipse cx="78" cy="34" rx="22" ry="12"/>
          <rect x="64" y="34" width="28" height="14"/>
          <ellipse cx="128" cy="96" rx="22" ry="14"/>
          <rect x="98" y="84" width="30" height="5" transform="rotate(-18 98 84)"/>
        </g>
      </svg>`;
    case "monkey_bike":
      return `<svg viewBox="0 0 180 140" width="180" height="140" aria-label="Mystery silhouette">
        <g fill="#2E2034">
          <circle cx="52" cy="102" r="22" fill="none" stroke="#2E2034" stroke-width="8"/>
          <circle cx="128" cy="102" r="22" fill="none" stroke="#2E2034" stroke-width="8"/>
          <path d="M52 102 L86 78 L128 102 M86 78 L108 62 M68 62 L92 78" stroke="#2E2034" stroke-width="7" fill="none"/>
          <ellipse cx="86" cy="58" rx="18" ry="14"/>
          <circle cx="96" cy="38" r="14"/>
          <circle cx="84" cy="34" r="6"/>
          <circle cx="108" cy="34" r="6"/>
          <path d="M72 60 Q48 48 56 30" stroke="#2E2034" stroke-width="6" fill="none" stroke-linecap="round"/>
        </g>
      </svg>`;
    case "dino_tea":
    default:
      return `<svg viewBox="0 0 180 140" width="180" height="140" aria-label="Mystery silhouette">
        <g fill="#2E2034">
          <ellipse cx="78" cy="92" rx="34" ry="26"/>
          <path d="M46 98 Q18 108 24 88 Q36 92 48 82 Z"/>
          <rect x="64" y="110" width="14" height="22" rx="5"/>
          <rect x="88" y="110" width="14" height="22" rx="5"/>
          <path d="M92 74 Q112 36 124 38 Q134 40 128 54 Q118 68 108 82 Z"/>
          <circle cx="126" cy="36" r="14"/>
          <rect x="132" y="66" width="18" height="14" rx="3"/>
          <path d="M150 69 Q158 72 150 77" stroke="#2E2034" stroke-width="4" fill="none"/>
        </g>
      </svg>`;
  }
}
