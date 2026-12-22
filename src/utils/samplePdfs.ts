/**
 * Generates minimal, spec-compliant PDF 1.4 binary buffers with WinAnsiEncoding
 * so Spanish sample documents are parsed natively by pdfjs-dist through the
 * exact same pipeline as user-downloaded PDF files.
 */

interface PdfLineSpec {
  text: string;
  size: number;
  bold?: boolean;
  gapAfter?: number;
}

interface PdfPageSpec {
  lines: PdfLineSpec[];
}

function escapePdfWinAnsi(input: string): string {
  // Normalize common Unicode punctuation to WinAnsi equivalents
  const normalized = input
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/•/g, '\x95')
    .replace(/…/g, '...');

  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      out += '\\' + normalized[i];
    } else if (code >= 0x20 && code <= 0x7e) {
      out += normalized[i];
    } else if (code >= 0x80 && code <= 0xff) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += ' ';
    }
  }
  return out;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildPdfBuffer(pages: PdfPageSpec[]): ArrayBuffer {
  const pageWidth = 595; // A4 width in pt
  const pageHeight = 842; // A4 height in pt
  const marginX = 56;
  const startY = 776;
  const objects: string[] = [];

  // Object 1: Catalog, Object 2: Pages, Object 3: Helvetica, Object 4: Helvetica-Bold
  const pageObjectIds: number[] = [];
  let nextObjId = 5;

  const pageEntries: { pageObjId: number; contentObjId: number; stream: string }[] = [];

  for (const page of pages) {
    const pageObjId = nextObjId++;
    const contentObjId = nextObjId++;
    pageObjectIds.push(pageObjId);

    const ops: string[] = ['BT'];
    let y = startY;

    for (const block of page.lines) {
      const approxChars = Math.max(24, Math.floor((pageWidth - marginX * 2) / (block.size * 0.51)));
      const wrapped = wrapText(block.text, approxChars);
      const fontName = block.bold ? '/F2' : '/F1';
      const lineStep = Math.round(block.size * 1.42);

      ops.push(`${fontName} ${block.size} Tf`);
      for (let i = 0; i < wrapped.length; i++) {
        if (y < 64) break;
        ops.push(`1 0 0 1 ${marginX} ${y} Tm (${escapePdfWinAnsi(wrapped[i])}) Tj`);
        y -= lineStep;
      }
      y -= block.gapAfter ?? 8;
    }

    ops.push('ET');
    const stream = ops.join('\n');
    pageEntries.push({ pageObjId, contentObjId, stream });
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`
  );
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`);

  for (const entry of pageEntries) {
    objects.push(
      `${entry.pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${entry.contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${entry.contentObjId} 0 obj\n<< /Length ${entry.stream.length} >>\nstream\n${entry.stream}\nendstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${offsets[i].toString().padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes.buffer;
}

export interface SampleSeedSpec {
  id: string;
  name: string;
  pinned: boolean;
  minutesAgo: number;
  data: ArrayBuffer;
  pageCount: number;
}

export function createSamplePdfSeeds(): SampleSeedSpec[] {
  const guidePages: PdfPageSpec[] = [
    {
      lines: [
        { text: 'Guía rápida de lectura fluida en Folio', size: 22, bold: true, gapAfter: 16 },
        { text: 'Cómo transformar cualquier PDF en una lectura cómoda', size: 14, bold: true, gapAfter: 10 },
        {
          text: 'Al abrir un documento extenso en la pantalla del teléfono, el texto original suele verse pequeño y obliga a hacer zoom horizontal constantemente. El modo fluido reorganiza los párrafos, encabezados y listas extraídos del PDF original para que puedas agrandar la letra libremente sin perder el ritmo.',
          size: 11,
          gapAfter: 12,
        },
        {
          text: 'Puedes alternar en cualquier momento entre Modo fluido y Modo original desde la barra superior o inferior. Folio recuerda la página exacta en la que te quedaste y la última vista que usaste en cada archivo.',
          size: 11,
          gapAfter: 16,
        },
        { text: 'Controles principales de lectura', size: 14, bold: true, gapAfter: 10 },
        { text: '• Botón de tamaño (Aa): desliza para ampliar el texto entre 100 % y 240 % manteniendo saltos de línea limpios.', size: 11, gapAfter: 6 },
        { text: '• Interlineado y tipografía: cambia entre sans moderna o serif clásica según tu comodidad visual.', size: 11, gapAfter: 6 },
        { text: '• Tema oscuro predeterminado: protege tu vista por la noche, con opción de cambiar a modo claro o sepia.', size: 11, gapAfter: 6 },
        { text: '• Chincheta de anclaje: fija tus PDF más importantes en la parte superior de la pantalla inicial.', size: 11, gapAfter: 14 },
        { text: 'Consejo para archivos descargados', size: 14, bold: true, gapAfter: 10 },
        {
          text: 'Usa el botón Abrir PDF para seleccionar uno o varios documentos desde tu carpeta Descargas en Android. Los archivos se guardan localmente en tu dispositivo para que puedas volver a abrirlos incluso sin conexión.',
          size: 11,
          gapAfter: 8,
        },
      ],
    },
    {
      lines: [
        { text: 'Lectura nocturna y contraste inteligente', size: 18, bold: true, gapAfter: 12 },
        {
          text: 'Cuando lees en modo original de noche, los PDF suelen tener fondo blanco intenso. Activa la opción Invertir páginas en la barra de herramientas para atenuar el brillo sin distorsionar las fotografías o esquemas.',
          size: 11,
          gapAfter: 12,
        },
        {
          text: 'En el modo fluido no necesitas invertir nada: el documento hereda automáticamente la paleta oscura o clara de la aplicación, respetando el contraste óptimo para lecturas largas.',
          size: 11,
          gapAfter: 16,
        },
        { text: 'Navegación por esquema y búsqueda', size: 14, bold: true, gapAfter: 10 },
        {
          text: 'Folio detecta automáticamente los títulos y subtítulos de cada PDF para construir un índice navegable. Toca el botón de índice para saltar directamente a cualquier sección o usa el buscador interno para localizar palabras clave al instante.',
          size: 11,
          gapAfter: 12,
        },
        { text: 'Atajos táctiles pensados para una mano', size: 14, bold: true, gapAfter: 10 },
        { text: '1. Toca el centro de la página para mostrar u ocultar las barras de lectura.', size: 11, gapAfter: 6 },
        { text: '2. Pellizca con dos dedos sobre el texto en modo fluido para ajustar el tamaño de fuente.', size: 11, gapAfter: 6 },
        { text: '3. Desliza el control de progreso inferior para avanzar rápidamente entre páginas.', size: 11, gapAfter: 12 },
      ],
    },
  ];

  const contractPages: PdfPageSpec[] = [
    {
      lines: [
        { text: 'Contrato de arrendamiento de vivienda', size: 21, bold: true, gapAfter: 14 },
        { text: 'Primera. Objeto del contrato', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'La parte arrendadora cede en alquiler a la parte arrendataria la vivienda situada en Avenida del Parque 214, piso 4, apartamento B, junto con las llaves de acceso al edificio y al garaje subterráneo número 18.',
          size: 11,
          gapAfter: 12,
        },
        {
          text: 'El inmueble se entrega en perfecto estado de conservación, con pintura reciente, instalaciones eléctricas y sanitarias revisadas, y mobiliario básico detallado en el inventario anexo firmado por ambas partes.',
          size: 11,
          gapAfter: 14,
        },
        { text: 'Segunda. Duración y prórroga', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'El plazo inicial de vigencia es de doce meses contados desde el primero de febrero de 2026. Finalizado dicho período, el contrato podrá prorrogarse anualmente por acuerdo escrito con treinta días de anticipación.',
          size: 11,
          gapAfter: 14,
        },
        { text: 'Tercera. Renta mensual y gastos', size: 14, bold: true, gapAfter: 8 },
        { text: '• Importe mensual de alquiler pagadero entre los días 1 y 5 de cada mes mediante transferencia bancaria.', size: 11, gapAfter: 6 },
        { text: '• Los consumos de energía eléctrica, agua potable e internet corren por cuenta del inquilino.', size: 11, gapAfter: 6 },
        { text: '• Los gastos comunes ordinarios del edificio se informarán mensualmente junto al comprobante correspondiente.', size: 11, gapAfter: 14 },
        { text: 'Cuarta. Depósito de garantía', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'La parte arrendataria entrega un depósito equivalente a un mes de alquiler, que será devuelto dentro de los quince días hábiles posteriores a la restitución de la vivienda en condiciones acordadas.',
          size: 11,
          gapAfter: 8,
        },
      ],
    },
    {
      lines: [
        { text: 'Quinta. Mantenimiento y uso responsable', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'El inmueble será destinado exclusivamente a vivienda familiar. Las reparaciones derivadas del desgaste habitual o fallos estructurales serán atendidas por la propiedad en un plazo razonable tras recibir aviso escrito.',
          size: 11,
          gapAfter: 12,
        },
        {
          text: 'No se podrán realizar modificaciones estructurales, instalaciones fijas ni subarriendos sin autorización previa y expresa por escrito de la parte arrendadora.',
          size: 11,
          gapAfter: 14,
        },
        { text: 'Sexta. Rescisión anticipada', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'Cualquiera de las partes podrá notificar la finalización anticipada del contrato con sesenta días corridos de antelación mediante correo electrónico certificado o nota firmada en el domicilio constituido.',
          size: 11,
          gapAfter: 14,
        },
        { text: 'Séptima. Inventario incluido', size: 14, bold: true, gapAfter: 8 },
        { text: '1. Cocina eléctrica de cuatro hornallas y campana extractora en funcionamiento.', size: 11, gapAfter: 6 },
        { text: '2. Calefón eléctrico de 60 litros con válvula de seguridad instalada.', size: 11, gapAfter: 6 },
        { text: '3. Dos equipos de aire acondicionado frío/calor con sus controles remotos.', size: 11, gapAfter: 6 },
        { text: '4. Juego completo de tres llaves de ingreso principal y dos mandos de garaje.', size: 11, gapAfter: 14 },
        {
          text: 'En prueba de conformidad se firman dos ejemplares del mismo tenor en fecha 18 de diciembre de 2026.',
          size: 11,
          gapAfter: 8,
        },
      ],
    },
  ];

  const designPages: PdfPageSpec[] = [
    {
      lines: [
        { text: 'Principios de tipografía digital', size: 22, bold: true, gapAfter: 16 },
        { text: 'La importancia de la longitud de línea', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'Una lectura cómoda no depende únicamente de elegir una fuente bonita. Cuando las líneas superan los ochenta caracteres o se comprimen en columnas estrechas, el ojo realiza esfuerzos innecesarios al saltar de un renglón al siguiente.',
          size: 11,
          gapAfter: 12,
        },
        {
          text: 'En pantallas móviles conviene priorizar una medida equilibrada entre treinta y cinco y sesenta caracteres por línea, acompañada de un interlineado generoso que evite que los renglones se fusionen entre sí.',
          size: 11,
          gapAfter: 16,
        },
        { text: 'Jerarquía y ritmo vertical', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'La diferencia entre un documento pesado y uno que invita a leer reside en la claridad de sus pausas. Los títulos breves, el espacio uniforme antes de cada sección y los márgenes amplios permiten escanear el contenido sin fatiga.',
          size: 11,
          gapAfter: 12,
        },
        { text: '• Contraste adecuado en lugar de negro absoluto sobre blanco puro.', size: 11, gapAfter: 6 },
        { text: '• Peso regular bien calibrado para párrafos largos en modo oscuro.', size: 11, gapAfter: 6 },
        { text: '• Separación consistente entre párrafos para mantener la orientación.', size: 11, gapAfter: 12 },
      ],
    },
    {
      lines: [
        { text: 'Lectura prolongada en teléfonos', size: 18, bold: true, gapAfter: 12 },
        {
          text: 'La mayoría de los documentos técnicos y artículos académicos siguen exportándose para papel tamaño carta o A4. Aunque ese formato resulta fiel para imprimir, obliga a ampliar y desplazar la página repetidamente en dispositivos de bolsillo.',
          size: 11,
          gapAfter: 12,
        },
        {
          text: 'El reordenamiento fluido resuelve esa distancia entre el diseño impreso y la pantalla táctil. Mantiene la estructura original del autor mientras adapta el tamaño de cada letra al gusto exacto de quien lee.',
          size: 11,
          gapAfter: 16,
        },
        { text: 'Conclusión práctica', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'Antes de descartar un documento largo por resultar incómodo en el teléfono, prueba ampliar la tipografía al 130 % o 150 % con una fuente serif de lectura. La diferencia en comodidad visual es inmediata.',
          size: 11,
          gapAfter: 8,
        },
      ],
    },
  ];

  const recipePages: PdfPageSpec[] = [
    {
      lines: [
        { text: 'Plan semanal de comidas simples', size: 21, bold: true, gapAfter: 14 },
        { text: 'Ingredientes básicos de despensa', size: 14, bold: true, gapAfter: 8 },
        { text: '• Arroz integral, lentejas cocidas y avena tradicional.', size: 11, gapAfter: 6 },
        { text: '• Tomate triturado natural, aceite de oliva extra virgen y limón.', size: 11, gapAfter: 6 },
        { text: '• Verduras de estación: calabacín, zanahoria, cebolla y espinaca fresca.', size: 11, gapAfter: 6 },
        { text: '• Especias esenciales: pimentón dulce, comino, pimienta negra y orégano.', size: 11, gapAfter: 16 },
        { text: 'Almuerzos rápidos (20 minutos)', size: 14, bold: true, gapAfter: 8 },
        {
          text: 'Lunes: Salteado de calabacín, garbanzos y espinaca con un toque de limón y semillas tostadas. Se conserva bien en envase hermético hasta dos días.',
          size: 11,
          gapAfter: 10,
        },
        {
          text: 'Martes: Arroz integral con verduras asadas al horno y salsa suave de yogur natural con ajo rallado y hierbas frescas.',
          size: 11,
          gapAfter: 10,
        },
        {
          text: 'Miércoles: Sopa cremosa de zanahoria y lentejas rojas con pan tostado integral. Ideal para preparar una olla grande y cenar sin prisas.',
          size: 11,
          gapAfter: 10,
        },
        {
          text: 'Jueves: Tortilla española ligera con cebolla caramelizada a fuego lento y ensalada verde con aceite de oliva.',
          size: 11,
          gapAfter: 8,
        },
      ],
    },
  ];

  return [
    {
      id: 'sample-guia-folio',
      name: 'Guía_lectura_fluida_Folio.pdf',
      pinned: true,
      minutesAgo: 18,
      data: buildPdfBuffer(guidePages),
      pageCount: guidePages.length,
    },
    {
      id: 'sample-contrato-2026',
      name: 'Contrato_arrendamiento_2026.pdf',
      pinned: false,
      minutesAgo: 135,
      data: buildPdfBuffer(contractPages),
      pageCount: contractPages.length,
    },
    {
      id: 'sample-tipografia',
      name: 'Principios_de_tipografia_digital.pdf',
      pinned: false,
      minutesAgo: 60 * 26,
      data: buildPdfBuffer(designPages),
      pageCount: designPages.length,
    },
    {
      id: 'sample-plan-semanal',
      name: 'Plan_semanal_comidas_simples.pdf',
      pinned: false,
      minutesAgo: 60 * 52,
      data: buildPdfBuffer(recipePages),
      pageCount: recipePages.length,
    },
  ];
}
