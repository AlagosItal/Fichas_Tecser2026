export interface Characteristic {
  label: string;
  value: string;
}

export interface Recurso {
  titulo: string;
  url: string;
  tipo: 'video' | 'link';
}

export interface TechnicalSheet {
  codigo: string;
  nombre: string;
  presentacion: string;
  brandName?: string;
  descripcion_tecnica: string;
  caracteristicas: Characteristic[];
  catalogoUrl: string;
  pagina2: {
    tabla_comparativa: { producto: string; propiedad: string; valor: string }[];
    aplicaciones_industriales: string[];
    detalles_proceso: string;
  };
  pagina3: {
    recursos: Recurso[];
    observaciones: string;
    contacto_comercial: string;
  };
}

export const CONTACTO_COMERCIAL = "Comunícate con nosotros\nNuestra central +56 2 2495 5100\ninfo@andexport.com";

export const DEFAULT_SHEET: TechnicalSheet = {
  codigo: "AU9010R",
  nombre: "TEFLÓN POROSO 0.10MM1000MM30M",
  presentacion: "Pliego",
  brandName: "",
  descripcion_tecnica: "Pliego de teflón poroso de 0.10mm, sin adhesivo, ideal para aplicaciones que requieren permeabilidad y antiadherencia. Este tejido combina fibra de vidrio con un menor contenido de recubrimiento de PTFE.",
  caracteristicas: [
    { label: "Ancho estándar", value: "1000 mm" },
    { label: "Espesor del soporte", value: "0.10 mm" },
    { label: "Peso del soporte", value: "140 g/m²" },
    { label: "Rango de Temperatura", value: "-73 a +260 °C" }
  ],
  catalogoUrl: "https://andexport.cl/catalogo-general",
  pagina2: {
    tabla_comparativa: [
      { producto: "AU9010R (Poroso)", propiedad: "Flujo de aire", valor: "20-60 cfm" },
      { producto: "Premium PTFE", propiedad: "Flujo de aire", valor: "Nulo" }
    ],
    aplicaciones_industriales: ["Industria Aeroespacial", "Sellado Térmico", "Moldeo de Elastómeros"],
    detalles_proceso: "Ideal para procesos de secado y curado bajo presión donde se requiere paso de aire."
  },
  pagina3: {
    recursos: [
      { titulo: "Catálogo del Proveedor", url: "No Disponible", tipo: "link" },
      { titulo: "Catálogo Andexport", url: "https://andexport.cl/catalogo", tipo: "link" },
      { titulo: "Video de Producto o Marca", url: "No Disponible", tipo: "video" },
      { titulo: "Sitio Web Andexport", url: "https://www.andexport.com", tipo: "link" }
    ],
    observaciones: "Almacenar en un lugar seco y ventilado, protegido de la humedad y de la exposición directa al sol. Verificar la compatibilidad del material y las condiciones de temperatura de su proceso antes del uso industrial.",
    contacto_comercial: CONTACTO_COMERCIAL
  }
};

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : v == null ? fallback : String(v));

export function isHttpUrl(value: unknown): value is string {
  return typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim());
}

/**
 * Convierte cualquier objeto (respuesta de la IA o ficha guardada con campos
 * faltantes) en una ficha completa y segura de mostrar: nunca deja de existir
 * un arreglo que la interfaz recorre.
 */
export function normalizeSheet(raw: any, base: TechnicalSheet = DEFAULT_SHEET): TechnicalSheet {
  const r = raw && typeof raw === 'object' ? raw : {};
  const p2 = r.pagina2 && typeof r.pagina2 === 'object' ? r.pagina2 : {};
  const p3 = r.pagina3 && typeof r.pagina3 === 'object' ? r.pagina3 : {};

  const caracteristicas = Array.isArray(r.caracteristicas)
    ? r.caracteristicas
        .filter((c: any) => c && typeof c === 'object')
        .map((c: any) => ({ label: str(c.label), value: str(c.value) }))
    : [];

  const tabla = Array.isArray(p2.tabla_comparativa)
    ? p2.tabla_comparativa
        .filter((c: any) => c && typeof c === 'object')
        .map((c: any) => ({ producto: str(c.producto), propiedad: str(c.propiedad), valor: str(c.valor) }))
    : [];

  const aplicaciones = Array.isArray(p2.aplicaciones_industriales)
    ? p2.aplicaciones_industriales.map((a: any) => str(a)).filter((a: string) => a.trim())
    : [];

  const recursosBase = base.pagina3.recursos;
  const recursosIn: any[] = Array.isArray(p3.recursos) ? p3.recursos : [];
  const recursos: Recurso[] = recursosIn
    .filter((x) => x && typeof x === 'object')
    .map((x, i) => ({
      titulo: str(x.titulo, recursosBase[i]?.titulo || 'Recurso'),
      url: str(x.url, 'No Disponible'),
      tipo: x.tipo === 'video' ? 'video' : 'link'
    }));

  return {
    codigo: str(r.codigo),
    nombre: str(r.nombre),
    presentacion: str(r.presentacion),
    brandName: str(r.brandName),
    descripcion_tecnica: str(r.descripcion_tecnica),
    caracteristicas,
    catalogoUrl: str(r.catalogoUrl),
    pagina2: {
      tabla_comparativa: tabla,
      aplicaciones_industriales: aplicaciones,
      detalles_proceso: str(p2.detalles_proceso)
    },
    pagina3: {
      recursos,
      observaciones: str(p3.observaciones),
      contacto_comercial: CONTACTO_COMERCIAL
    }
  };
}

/** Datos guardados en Firestore: la ficha más fotos y metadatos. */
export interface StoredFicha extends TechnicalSheet {
  productPhotos?: (string | null)[];
  specTablePhoto?: string | null;
  brandLogo?: string | null;
  updatedAt?: string;
  updatedBy?: string;
}
