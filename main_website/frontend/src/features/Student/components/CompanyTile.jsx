import { useState } from 'react';
import { initialOf, tileColor } from '../home/homeData';

/**
 * Renders a company's uploaded logo inside a crisp white square, falling back
 * to the colored brand-initial tile when no logo exists or if loading fails.
 */
export default function CompanyTile({ name, logoUrl, size = 40, radius = 10 }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const showLogo = Boolean(logoUrl && failedUrl !== logoUrl);

  if (showLogo) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size, borderRadius: radius }}
        className="flex shrink-0 items-center justify-center overflow-hidden border border-[#E1E5F2] bg-white p-1"
      >
        <img
          src={logoUrl}
          alt=""
          onError={() => setFailedUrl(logoUrl)}
          className="size-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: tileColor(name),
        fontSize: Math.max(14, Math.round(size * 0.4))
      }}
      className="flex shrink-0 items-center justify-center font-bold text-white"
    >
      {initialOf(name)}
    </span>
  );
}
