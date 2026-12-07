// Ajuste de hojas A4 antes de imprimir / exportar a PDF.
// Cada hoja imprime en exactamente una página (296 mm útiles). Si el contenido
// es más alto, se reduce proporcionalmente (zoom) para que nunca se recorte.

const PAGE_HEIGHT_PX = (296 / 25.4) * 96;

export function fitSheetsToPage(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('.a4-sheet').forEach((sheet) => {
    const inner = sheet.firstElementChild as HTMLElement | null;
    if (!inner) return;
    inner.style.zoom = '';
    const natural = inner.scrollHeight;
    if (natural > PAGE_HEIGHT_PX) {
      inner.style.zoom = String(Math.floor((PAGE_HEIGHT_PX / natural) * 1000) / 1000);
    }
  });
}

export function resetSheetsFit(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('.a4-sheet').forEach((sheet) => {
    const inner = sheet.firstElementChild as HTMLElement | null;
    if (inner) inner.style.zoom = '';
  });
}
