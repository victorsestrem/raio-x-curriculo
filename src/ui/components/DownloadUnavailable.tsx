/** In the place of the download card when its code could not be loaded. */
export function DownloadUnavailable() {
  return (
    <p
      role="alert"
      className="mt-6 rounded-control border border-amber/25 bg-amber-bg px-3.5 py-3 text-sm leading-snug text-amber"
    >
      Não conseguimos carregar o download. Confira a internet e recarregue a página.
    </p>
  );
}
