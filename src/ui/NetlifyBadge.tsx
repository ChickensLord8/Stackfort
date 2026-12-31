export function NetlifyBadge() {
  return (
    <a
      href="https://www.netlify.com"
      target="_blank"
      rel="noopener noreferrer"
      className="pointer-events-auto mx-auto mt-3 mb-1 inline-flex min-h-[32px] shrink-0 items-center rounded-lg border border-[#b08e5c]/45 bg-[#1b1610]/86 px-3 py-1 text-xs font-medium text-[#f2e8cf] transition-colors hover:border-[#f2c155] hover:bg-[#2b2217] whitespace-nowrap"
    >
      This site is powered by&nbsp;<span className="font-bold text-[#5fe3da]">Netlify</span>
    </a>
  );
}
