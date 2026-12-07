import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { verifyTeamRequest } from '@/lib/server-auth';
import { fetchPageText } from '@/lib/fetch-url';
import { CONTACTO_COMERCIAL, isHttpUrl, normalizeSheet } from '@/lib/sheet';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const DEFAULT_MODELS = [
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite"
];

const URL_REGEX = /https?:\/\/[^\s"'<>)\]]+/gi;

function collectUrls(...texts: (string | null | undefined)[]): Set<string> {
  const found = new Set<string>();
  for (const t of texts) {
    if (!t) continue;
    for (const m of t.matchAll(URL_REGEX)) found.add(m[0].replace(/[.,;]+$/, '').toLowerCase());
  }
  return found;
}

export async function POST(req: NextRequest) {
  // Solo el equipo autorizado puede usar la IA (consume cuota de pago).
  const auth = await verifyTeamRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    // Preferir GEMINI_API_KEY (solo servidor). Se mantiene NEXT_PUBLIC_GEMINI_API_KEY como respaldo
    // porque hoy es la variable configurada en Vercel, pero esa se expone en el navegador:
    // conviene migrarla a GEMINI_API_KEY y borrar la pública.
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'No se encontró GEMINI_API_KEY. Configura la variable de entorno en Vercel o .env.local.' },
        { status: 400 }
      );
    }

    const { inputText, inputUrl, inputCatalogUrl, productPhotos, specTablePhoto, files, pdfText } = await req.json();

    // La IA no navega por sí sola: el servidor lee los enlaces y le entrega el texto.
    const [refPage, catalogPage] = await Promise.all([
      fetchPageText(inputUrl),
      fetchPageText(inputCatalogUrl)
    ]);

    const allowedUrls = collectUrls(inputText, inputUrl, inputCatalogUrl, pdfText, refPage, catalogPage);
    allowedUrls.add('https://www.andexport.com');

    const parts: any[] = [
      {
        text: `Actúa como Ingeniero Senior de Comercial Andexport Chile. Genera una ficha técnica de 3 PÁGINAS con los datos proporcionados.

        INPUTS:
        Texto: ${inputText || 'No especificado'}
        URL: ${inputUrl || 'No especificada'}
        URL CATÁLOGO: ${inputCatalogUrl || 'No especificada'}
        ${refPage ? `\n--- CONTENIDO LEÍDO DE LA URL DE REFERENCIA ---\n${refPage}\n-----------------------------------------------\n` : (inputUrl ? '\n(No fue posible leer el contenido de la URL de referencia; no supongas lo que dice.)\n' : '')}
        ${catalogPage ? `\n--- CONTENIDO LEÍDO DE LA URL DE CATÁLOGO ---\n${catalogPage}\n-----------------------------------------------\n` : ''}
        ${pdfText ? `\n--- INFORMACIÓN EXTRAÍDA DE DOCUMENTOS / MANUALES PDF ---\n${pdfText}\n-----------------------------------------------------------\n` : ''}

        REGLAS:
        0. NO INVENTES DATOS. Usa únicamente información presente en los inputs, documentos, imágenes y contenido leído arriba. Si un dato técnico (valor, norma, certificación, aplicación, marca, código) no aparece en esas fuentes, escribe "No especificado" o no lo incluyas. Nunca completes con valores típicos ni con datos de otros productos.
        1. TRADUCE todo al ESPAÑOL TÉCNICO.
        2. El campo "codigo" DEBE extraerse de la tabla de especificaciones adjunta (imagen o PDF). Si hay múltiples códigos, lista el primero o el que mejor corresponda al producto. Si no hay tabla, usa el código del texto. Si no existe ninguno, deja "".
        3. Página 1: Datos básicos y características (hasta 8, solo las respaldadas por las fuentes). Si la data incluye adhesivo, textura, espesor o unidad, inclúyelo detalladamente dentro de la 'descripcion_tecnica'.
        4. Página 2: Tabla comparativa (solo con valores que aparezcan en las fuentes; si no hay base para comparar, entrega la tabla con las propiedades del propio producto) y aplicaciones industriales respaldadas por las fuentes.
        5. Página 3: "observaciones" debe contener recomendaciones relevantes para ESTE tipo de producto (manejo, almacenamiento, compatibilidad), sin advertencias que no correspondan al producto (por ejemplo, no hables de voltaje ni conexión a tierra si el producto no es eléctrico). Incluye una lista EXACTA de 4 recursos en el orden especificado.
        6. En "recursos", usa SOLO URLs que aparezcan en los inputs; si no hay una, escribe exactamente "No Disponible".
        7. SOPORTE (Usa estos valores EXACTOS literal):
           - Comercial: "Comunícate con nosotros\\nNuestra central +56 2 2495 5100\\ninfo@andexport.com"

        Devuelve JSON con esta estructura exacta:
        {
          "codigo": "string", "nombre": "string", "presentacion": "string", "brandName": "string", "descripcion_tecnica": "string",
          "caracteristicas": [{"label": "string", "value": "string"}],
          "catalogoUrl": "string",
          "pagina2": { "tabla_comparativa": [{"producto": "string", "propiedad": "string", "valor": "string"}], "aplicaciones_industriales": ["string"], "detalles_proceso": "string" },
          "pagina3": {
            "recursos": [
              {"titulo": "Catálogo del Proveedor", "url": "URL o 'No Disponible'", "tipo": "link"},
              {"titulo": "Catálogo Andexport", "url": "URL o 'No Disponible'", "tipo": "link"},
              {"titulo": "Video de Producto o Marca", "url": "URL o 'No Disponible'", "tipo": "video"},
              {"titulo": "Sitio Web Andexport", "url": "https://www.andexport.com", "tipo": "link"}
            ],
            "observaciones": "string", "contacto_comercial": "string"
          }
        }`
      }
    ];

    const pushImage = (data: string | null | undefined) => {
      if (!data || typeof data !== 'string') return;
      const clean = data.includes(',') ? data.split(',')[1] : data;
      parts.push({ inlineData: { data: clean, mimeType: 'image/jpeg' } });
    };

    // Foto de la tabla de especificaciones, fotos de producto e imágenes optimizadas
    pushImage(specTablePhoto);
    if (Array.isArray(productPhotos)) productPhotos.forEach((p: string | null) => pushImage(p));
    if (Array.isArray(files)) {
      files.forEach((f: { base64: string; type: string }) => {
        if (f?.base64 && f?.type && (f.type.startsWith('image/') || f.type === 'application/pdf')) {
          parts.push({ inlineData: { data: f.base64, mimeType: f.type } });
        }
      });
    }

    const genAI = new GoogleGenAI({ apiKey });

    // Cadena de contingencia de modelos; se puede cambiar con GEMINI_MODELS="a,b,c"
    const candidateModels = (process.env.GEMINI_MODELS || '')
      .split(',').map((m) => m.trim()).filter(Boolean);
    const models = candidateModels.length ? candidateModels : DEFAULT_MODELS;

    let result: any = null;
    let lastError: any = null;

    for (const modelName of models) {
      try {
        result = await genAI.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts }],
          config: { responseMimeType: "application/json", temperature: 0.2 }
        });
        if (result && result.text) break;
      } catch (err: any) {
        lastError = err;
        console.warn(`Error con modelo ${modelName}:`, err?.message || err);
      }
    }

    if (!result || !result.text) {
      throw lastError || new Error("No se pudo obtener respuesta de los modelos de Gemini.");
    }

    const rawText = result.text.trim();
    const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();

    let parsed: any;
    try {
      parsed = JSON.parse(cleanedText);
    } catch {
      throw new Error('La IA devolvió una respuesta que no se pudo leer. Intenta generar nuevamente.');
    }

    const sheet = normalizeSheet(parsed);

    // Evita enlaces inventados: solo se conservan URLs presentes en lo que entregó el usuario.
    const isAllowed = (u: string) => {
      const norm = u.trim().replace(/[.,;]+$/, '').toLowerCase();
      if (allowedUrls.has(norm)) return true;
      return [...allowedUrls].some((a) => norm.startsWith(a) || a.startsWith(norm));
    };
    sheet.pagina3.recursos = sheet.pagina3.recursos.map((r) => ({
      ...r,
      url: isHttpUrl(r.url) && isAllowed(r.url) ? r.url.trim() : 'No Disponible'
    }));
    if (!(isHttpUrl(sheet.catalogoUrl) && isAllowed(sheet.catalogoUrl))) {
      sheet.catalogoUrl = isHttpUrl(inputCatalogUrl) ? inputCatalogUrl.trim() : '';
    }
    sheet.pagina3.contacto_comercial = CONTACTO_COMERCIAL;

    return NextResponse.json(sheet);

  } catch (error: any) {
    console.error("Error en API /api/generate:", error);

    let errorMessage = "Ocurrió un error al procesar la solicitud con Gemini.";

    if (error?.message) {
      try {
        const parsed = JSON.parse(error.message);
        errorMessage = parsed?.error?.message || error.message;
      } catch (_) {
        errorMessage = error.message;
      }
    }

    const lower = errorMessage.toLowerCase();
    if (lower.includes('high demand') || lower.includes('503') || lower.includes('unavailable')) {
      errorMessage = "Los servidores de IA están experimentando una alta demanda temporal. Por favor reintenta en unos instantes.";
    } else if (lower.includes('resource_exhausted') || lower.includes('429')) {
      errorMessage = "Límite de cuota alcanzado. Espera un momento antes de volver a generar.";
    }

    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
