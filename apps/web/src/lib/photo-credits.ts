// LICENCAS, credito() and paginaDaFoto() of fotos.js.

/** The open licenses the app shows, by the codes of iNaturalist. */
export const LICENSES: Record<string, string> = {
  cc0: 'domínio público',
  'cc-by': 'CC BY',
  'cc-by-nc': 'CC BY-NC',
  'cc-by-sa': 'CC BY-SA',
  'cc-by-nc-sa': 'CC BY-NC-SA',
};

/** Who took a photo and under which license. The field names are those of the data. */
export function photoCredit(photo: { autor: string; lic: string }): string {
  return `${photo.autor}, ${LICENSES[photo.lic] || photo.lic}`;
}

/** The page of a photo on iNaturalist. */
export function photoPage(id: number): string {
  return `https://www.inaturalist.org/photos/${id}`;
}
