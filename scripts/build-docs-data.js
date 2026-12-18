const fs = require('fs');
const path = require('path');

const SOURCE_JSON = 'D:\\Users\\valen\\AppData\\Local\\Temp\\twg\\1797476520\\run.9yBg81\\stdout.json';
const OUT_DIR = path.join(__dirname, '..');
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE_CONFLUENCE_URL = 'https://ingensoft.atlassian.net/wiki/spaces/~712020dc3cc3bda29b4f0297c08b7df203b0f7/pages';

const META = {
  '360450':   { order: 1,  code: 'Inicio',        phase: 'Inicio',                      shortTitle: 'Portada — Asistencia QR y NFC' },
  '360455':   { order: 2,  code: 'TP2 · Acta',    phase: 'Iniciación',                  shortTitle: 'Acta de Constitución (Charter)' },
  '426002':   { order: 3,  code: 'TP2 Bis',       phase: 'Iniciación',                  shortTitle: 'Comunicaciones y Stakeholders' },
  '13271041': { order: 4,  code: 'Evidencia',     phase: 'Iniciación',                  shortTitle: 'Evidencia de Reuniones' },
  '262361':   { order: 5,  code: 'TP3 · SRS',     phase: 'Requisitos y Alcance',        shortTitle: 'Documento de Requisitos (DRP)' },
  '851972':   { order: 6,  code: 'TP4 · Alcance', phase: 'Requisitos y Alcance',        shortTitle: 'Enunciado del Alcance' },
  '1179649':  { order: 7,  code: 'TP5 · EDT',     phase: 'Requisitos y Alcance',        shortTitle: 'Diagrama y Diccionario EDT/WBS' },
  '1835021':  { order: 8,  code: 'TP7 · Matriz',  phase: 'Requisitos y Alcance',        shortTitle: 'Matriz de Trazabilidad' },
  '4620289':  { order: 9,  code: 'TP8 · Act.',    phase: 'Planificación',               shortTitle: 'Actividades y Secuenciamiento' },
  '5439490':  { order: 10, code: 'Riesgos',       phase: 'Planificación',               shortTitle: 'Matriz de Riesgo (R01–R17)' },
  '5373967':  { order: 11, code: 'Tiempo',        phase: 'Planificación',               shortTitle: 'Matriz de Tiempo (465 h + 97 h)' },
  '6127627':  { order: 12, code: 'Costo',         phase: 'Planificación',               shortTitle: 'Matriz de Costo (US$ 5.447)' },
  '19398657': { order: 13, code: 'Adquisiciones', phase: 'Planificación',               shortTitle: 'Matriz de Adquisiciones' },
  '19759105': { order: 14, code: 'Cambios',       phase: 'Control, Calidad y Personas', shortTitle: 'Plan de Gestión de Cambios' },
  '21463042': { order: 15, code: 'ISII-011',      phase: 'Control, Calidad y Personas', shortTitle: 'Competencias y Plan de Mejora' },
  '21495810': { order: 16, code: 'ISII-012',      phase: 'Control, Calidad y Personas', shortTitle: 'Calidad ISO 25010/20000/12207/33000' },
  '21430276': { order: 17, code: 'Conocimiento',  phase: 'Control, Calidad y Personas', shortTitle: 'Gestión del Conocimiento y Marco Legal' },
  '23396353': { order: 18, code: 'Desempeño',     phase: 'Control, Calidad y Personas', shortTitle: 'Evaluación del Desempeño 360°' },
};

function splitSections(markdown, fallbackTitle) {
  const lines = String(markdown || '').split(/\r?\n/);
  const sections = [];
  let current = { title: fallbackTitle, level: 1, lines: [] };

  for (const line of lines) {
    const m = line.match(/^(#{1,3})\s+(.+?)\s*$/);
    if (m) {
      if (current.lines.join('\n').trim()) {
        sections.push({
          title: current.title,
          level: current.level,
          text: current.lines.join('\n').trim(),
        });
      }
      const cleanHeading = m[2].replace(/\\([.\-_])/g, '$1').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      current = { title: cleanHeading || fallbackTitle, level: m[1].length, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.join('\n').trim()) {
    sections.push({
      title: current.title,
      level: current.level,
      text: current.lines.join('\n').trim(),
    });
  }
  return sections;
}

const raw = JSON.parse(fs.readFileSync(SOURCE_JSON, 'utf8'));
const docs = raw.data.items
  .filter((it) => it.ok && it.data)
  .map((it) => {
    const d = it.data;
    const m = META[d.id] || { order: 99, code: 'Doc', phase: 'Otros', shortTitle: d.title };
    const markdown = (d.body && d.body.value) || '';
    return {
      id: String(d.id),
      order: m.order,
      code: m.code,
      phase: m.phase,
      title: d.title,
      shortTitle: m.shortTitle,
      url: `${BASE_CONFLUENCE_URL}/${d.id}`,
      snapshotToken: d.snapshotToken || '',
      markdown,
      sections: splitSections(markdown, d.title),
    };
  })
  .sort((a, b) => a.order - b.order);

// 3 secuencias gráficas de trazabilidad completa a través de TODOS los documentos
const flows = [
  {
    id: 'caso-142-qr-geofencing',
    badge: 'Caso Estrella · Rama 1.4',
    title: 'EDT 1.4.2 — Módulo de Fichado QR y Geofencing',
    subtitle: 'Recorrido completo de un requisito central desde el Acta hasta el Desempeño 360° y la Wiki (14 documentos conectados).',
    nodes: [
      {
        step: 1,
        docId: '360455',
        docCode: 'TP2 · Acta',
        title: 'Origen, Anti-Spoofing y Hito H3',
        summary: 'Define geofencing obligatorio, control anti-spoofing (4.2), QR de 10 s y 0 registros fuera de radio.',
        highlight: 'Control de Fraude por Ubicación',
        tag: 'Iniciación',
      },
      {
        step: 2,
        docId: '426002',
        docCode: 'TP2 Bis',
        title: 'Partes Interesadas',
        summary: 'Docentes piden habilitar QR en <10 s; Alumnos piden fichado simple y tolerante a red móvil.',
        highlight: 'habilitar sesiones de fichado',
        tag: 'Iniciación',
      },
      {
        step: 3,
        docId: '262361',
        docCode: 'TP3 · SRS',
        title: 'Requisitos BR-01.2 y RS-01 a RS-10',
        summary: 'RS-01 (QR 10 s), RS-02 (100 m + 50 m), RS-03 (aislamiento), RS-04 (no reuso), RS-07 (latencia 30 s), RS-10 (NFC backend).',
        highlight: 'RS-02',
        tag: 'Requisitos',
      },
      {
        step: 4,
        docId: '851972',
        docCode: 'TP4 · Alcance',
        title: 'Criterio de Aceptación y Geofencing',
        summary: '0 fichajes fuera de 100 m + 50 m de tolerancia; reducción del 70 % en tiempo de toma de lista.',
        highlight: 'Integridad de Fichado',
        tag: 'Alcance',
      },
      {
        step: 5,
        docId: '1179649',
        docCode: 'TP5 · EDT',
        title: 'Paquete de Trabajo 1.4.2',
        summary: '85 h asignadas (19/09 al 09/10). Responsables: MA y FB; participa VN; aprueba JV.',
        highlight: '1.4.2 — MÓDULO DE FICHADO POR QR Y GEOFENCING',
        tag: 'EDT',
      },
      {
        step: 6,
        docId: '1835021',
        docCode: 'TP7 · Trazabilidad',
        title: 'Vínculo Requisito → EDT → QA',
        summary: 'Conecta BR-01.2, StR-04/08/09/11 y RS-01..04 con 1.4.2 y sus escenarios de prueba en QA/UAT.',
        highlight: 'RS-02',
        tag: 'Trazabilidad',
      },
      {
        step: 7,
        docId: '4620289',
        docCode: 'TP8 · Actividades',
        title: '3 Actividades: A01, A02 y A03',
        summary: '1.4.2.A01 Cámara (US$ 250) → 1.4.2.A02 API Geofencing (US$ 350) → 1.4.2.A03 Anti-spoofing (US$ 250).',
        highlight: '1.4.2.A02',
        tag: 'Actividades',
      },
      {
        step: 8,
        docId: '5439490',
        docCode: 'Matriz de Riesgo',
        title: 'R05 — Imprecisión GPS (Muy Alto 16)',
        summary: 'Riesgo más crítico del proyecto (P=4, I=4). Afecta 1.4.2.A02 y 1.4.2.A03.',
        highlight: 'R05',
        tag: 'Riesgos',
      },
      {
        step: 9,
        docId: '5373967',
        docCode: 'Matriz de Tiempo',
        title: '85 h desarrollo + 16 h resolución R05',
        summary: 'Total potencial: 101 h. Plan de contingencia: sumar a VN para recalibración en campo con gama baja.',
        highlight: '1.4.2 Módulo Fichado QR',
        tag: 'Tiempo',
      },
      {
        step: 10,
        docId: '6127627',
        docCode: 'Matriz de Costo',
        title: 'US$ 850 base + US$ 160 contingencia',
        summary: 'R05 aporta US$ 112 (70 % × US$ 160) a la reserva de contingencia total de US$ 432.',
        highlight: '1.4.2 Módulo Fichado QR',
        tag: 'Costo',
      },
      {
        step: 11,
        docId: '19759105',
        docCode: 'Gestión de Cambios',
        title: 'Acción Correctiva (sin elevar >10%)',
        summary: 'Activar el plan de contingencia de R05 lo aprueba JV y se descuenta de la reserva de US$ 432.',
        highlight: 'ACCIÓN CORRECTIVA',
        tag: 'Cambios',
      },
      {
        step: 12,
        docId: '21463042',
        docCode: 'ISII-011 · Competencias',
        title: 'Brecha B01 → A01 + Condicional A10',
        summary: 'FB y MA pasan H5 de 1 a 3. El 06/10 falla 2/20 en gama baja, se activa A10 (VN, 12 h, US$ 120) y cierra 20/20.',
        highlight: 'B01 Geofencing',
        tag: 'Competencias',
      },
      {
        step: 13,
        docId: '21495810',
        docCode: 'ISII-012 · Calidad',
        title: 'ISO 25010: Autenticidad y Resistencia',
        summary: 'Valida QR firmado (10 s), geofencing y anti-spoofing bajo las características de Seguridad y Fiabilidad.',
        highlight: 'Autenticidad',
        tag: 'Calidad ISO',
      },
      {
        step: 14,
        docId: '23396353',
        docCode: 'Desempeño 360°',
        title: 'Verificación de Aprendizaje (FB/MA/VN)',
        summary: 'Evidencia documentada: 20/20 puntos + prueba de campo 3/3 celulares gama baja (09/10).',
        highlight: 'H5 Geofencing',
        tag: 'Personas',
      },
    ],
  },
  {
    id: 'caso-144-justificaciones-ley25326',
    badge: 'Caso Legal y Datos · Rama 1.4',
    title: 'EDT 1.4.4 — Justificaciones y Protección de Datos (Ley 25.326)',
    subtitle: 'Cómo se traza el cumplimiento legal y de privacidad de certificados médicos en todo el proyecto.',
    nodes: [
      { step: 1, docId: '360455', docCode: 'TP2 · Acta', title: 'Restricción Legal Ley 25.326', summary: 'Protección de datos personales y de salud en justificaciones; 0 incidentes de incumplimiento.', highlight: 'Ley N.º 25.326', tag: 'Iniciación' },
      { step: 2, docId: '262361', docCode: 'TP3 · SRS', title: 'BR-02, StR-02/06/10, RS-12 y RS-13', summary: 'Adjuntos PDF/JPG, consentimiento obligatorio y acceso restringido (alumno, docente, admin).', highlight: 'RS-12', tag: 'Requisitos' },
      { step: 3, docId: '1179649', docCode: 'TP5 · EDT', title: 'Paquete de Trabajo 1.4.4', summary: '35 h (10/10 al 27/10). Responsable: FB; participa MA; aprueba JV.', highlight: '1.4.4 — MÓDULO DE AUTOGESTIÓN', tag: 'EDT' },
      { step: 4, docId: '1835021', docCode: 'TP7 · Trazabilidad', title: 'Pruebas de Acceso Cruzado', summary: 'Escenario: docente de otra materia intenta abrir certificado médico → Acceso Denegado.', highlight: 'RS-12', tag: 'Trazabilidad' },
      { step: 5, docId: '4620289', docCode: 'TP8 · Actividades', title: 'A03 Archivo → A01 Carga → A02 Panel', summary: '3 actividades encadenadas: US$ 80 + US$ 150 + US$ 120 = US$ 350.', highlight: '1.4.4', tag: 'Actividades' },
      { step: 6, docId: '5439490', docCode: 'Matriz de Riesgo', title: 'R07 — Ambigüedad Reglas (Medio 9)', summary: 'P=3, I=3. Si cambian reglas de aprobación médica, genera retrabajo de 8 h (US$ 80).', highlight: 'R07', tag: 'Riesgos' },
      { step: 7, docId: '5373967', docCode: 'Matriz de Tiempo', title: '35 h desarrollo + 8 h contingencia', summary: 'Total potencial: 43 h. Contingencia ejecutada por FB y MA dentro del desarrollo.', highlight: '1.4.4 Justificaciones', tag: 'Tiempo' },
      { step: 8, docId: '6127627', docCode: 'Matriz de Costo', title: 'US$ 350 base + US$ 40 reserva', summary: 'R07 tiene probabilidad 50 % × US$ 80 = US$ 40 en la reserva de contingencia.', highlight: '1.4.4 Justificaciones', tag: 'Costo' },
      { step: 9, docId: '21463042', docCode: 'ISII-011 · Competencias', title: 'Brecha B03 → Acción A03 (4 h)', summary: 'Autoestudio grupal de Ley 25.326 y OWASP Top 10; 24/24 accesos cruzados rechazados.', highlight: 'B03 Protección de datos', tag: 'Competencias' },
      { step: 10, docId: '21495810', docCode: 'ISII-012 · Calidad', title: 'ISO 25010 Confidencialidad + 20000-1', summary: 'Confidencialidad (100 % accesos cruzados denegados) y cláusula 8.7.3 Seguridad de la información.', highlight: 'Confidencialidad', tag: 'Calidad ISO' },
      { step: 11, docId: '21430276', docCode: 'Conocimiento', title: 'Marco Legal y Datos Sensibles', summary: 'Secciones 15 y 16: Ley 25.326, Res. AAIP 47/2018, clasificación Sensible y protocolo ante incidentes.', highlight: 'Manejo de información sensible', tag: 'Marco Legal' },
    ],
  },
  {
    id: 'caso-161-infra-despliegue',
    badge: 'Caso Infraestructura y Cierre · Rama 1.6',
    title: 'EDT 1.6.1 — Infraestructura VPS, Dominio y Despliegue',
    subtitle: 'Desde la restricción presupuestaria del Acta hasta la compra en Hostinger, ensayo en VM y transición ISO 12207.',
    nodes: [
      { step: 1, docId: '360455', docCode: 'TP2 · Acta', title: 'Presupuesto Base y Uptime 99%', summary: 'Hostinger KVM 1 (~US$ 4,99/mes), dominio .com.ar (~US$ 10–15/año), PostgreSQL US$ 0 y 99 % uptime.', highlight: 'Recursos Financieros Preaprobados', tag: 'Iniciación' },
      { step: 2, docId: '262361', docCode: 'TP3 · SRS', title: 'BR-05, RS-06 y RS-08', summary: 'Sostenibilidad económica open source, 300 req/min (<2 s) y disponibilidad mínima del 99 %.', highlight: 'RS-08', tag: 'Requisitos' },
      { step: 3, docId: '1179649', docCode: 'TP5 · EDT', title: 'Paquete de Trabajo 1.6.1', summary: '12 h (07/11 al 10/11). Responsables: FB y JV. 72 h de uptime antes de la firma del 13/11.', highlight: '1.6.1 — CONFIGURACIÓN E INFRAESTRUCTURA', tag: 'EDT' },
      { step: 4, docId: '4620289', docCode: 'TP8 · Actividades', title: 'A01 VPS → A02 Postgres → A03 SSL/DNS', summary: '3 actividades: US$ 40 + US$ 50 + US$ 50 = US$ 140.', highlight: '1.6.1', tag: 'Actividades' },
      { step: 5, docId: '5439490', docCode: 'Matriz de Riesgo', title: 'R10, R15 y Riesgos Post-H6', summary: 'R10 capacidad VPS (Medio 8), R15 DNS/SSL (Medio 6) + caída VPS y vencimiento de dominio post-cierre.', highlight: 'R15', tag: 'Riesgos' },
      { step: 6, docId: '6127627', docCode: 'Matriz de Costo', title: 'US$ 140 esfuerzo + OC-01/OC-02', summary: 'Sección 8 detalla VPS (~US$ 4,99/mes), dominio (~US$ 10–15/año) y eventual upgrade R08 (US$ 5).', highlight: '8. Otros costos', tag: 'Costo' },
      { step: 7, docId: '19398657', docCode: 'Adquisiciones', title: 'Hostinger (4,50) vs DonWeb y DO', summary: 'Comparación ponderada, OC-01/OC-02 compradas el 30/10, calificación acumulada 4,40 (B) por backup.', highlight: 'Hosting VPS: comparación ponderada', tag: 'Compras' },
      { step: 8, docId: '21463042', docCode: 'ISII-011 · Competencias', title: 'Brecha B05 → A05 Ensayo en VM', summary: 'FB ensaya despliegue completo con checklist en 3 h 10 min; no hizo falta activar A11/A12.', highlight: 'B05 Infraestructura', tag: 'Competencias' },
      { step: 9, docId: '21495810', docCode: 'ISII-012 · Calidad', title: 'ISO 12207 Transición + Backup', summary: 'Detecta la debilidad en recuperación (falta probar restauración de backup) y plan de rollback.', highlight: 'Transición del software', tag: 'Calidad ISO' },
      { step: 10, docId: '21430276', docCode: 'Conocimiento', title: 'Transferencia de Credenciales (H6)', summary: 'Credenciales clasificadas como Confidenciales (nunca en Git/wiki) y traspaso formal al admin UNViMe.', highlight: 'Transferencia al cierre', tag: 'Cierre' },
    ],
  },
];

const edtBranches = [
  {
    id: '1.1',
    code: 'Rama 1.1',
    title: 'Dirección y Gestión del Proyecto',
    hoursBase: 60,
    hoursRisk: 11,
    costBase: 'US$ 735',
    costReserve: 'US$ 58,50',
    budget: 'US$ 793,50',
    owner: 'Julio Villegas (Director / PMO)',
    pdts: [
      { code: '1.1.1', name: 'Project Charter (Acta de Constitución)', hours: '25 h', dates: '21/08 – 28/08' },
      { code: '1.1.2', name: 'Informes Quincenales de Avance', hours: '20 h', dates: '21/08 – 15/11' },
      { code: '1.1.3', name: 'Control de Cambios y Riesgos', hours: '15 h', dates: '21/08 – 15/11' },
    ],
    origin: [
      { docId: '360455', docCode: 'TP2 · Acta', label: 'Director, Sponsor y Umbral 10%', detail: 'Autoridad de JV, rol del Lic. Muñoz y frecuencia quincenal (días 15 y 30).', sectionHint: '1 - Director del proyecto', highlight: 'Director de Proyecto' },
      { docId: '426002', docCode: 'TP2 Bis', label: 'Comunicaciones Formales', detail: 'Envío de informes 1.1.2 y cambios 1.1.3 a innovacion@unvime.edu.ar.', sectionHint: 'Comunicaciones', highlight: '1.1.2' },
      { docId: '262361', docCode: 'TP3 · SRS', label: 'Requisitos del Proyecto (RP-01..04)', detail: 'Plazo 12 semanas, presupuesto ±10%, 480 h y reportes quincenales.', sectionHint: '5. Requisitos del Proyecto', highlight: 'RP-01' },
    ],
    center: { docId: '1179649', docCode: 'TP5 · EDT', label: 'Diccionario EDT — Rama 1.1', sectionHint: '1.1.1 — PROJECT CHARTER', highlight: '1.1.1' },
    planning: [
      { docId: '1835021', docCode: 'TP7 · Trazabilidad', label: 'Trazabilidad RP-01 a RP-04', detail: 'Vincula BR-01.1/02/03 y RP-01..04 con 1.1.1, 1.1.2 y 1.1.3.', sectionHint: 'Matriz de Trazabilidad', highlight: 'RP-01' },
      { docId: '4620289', docCode: 'TP8 · Actividades', label: '9 Actividades (1.1.1.A01..1.1.3.A03)', detail: 'Secuenciamiento de alineación, 6 informes quincenales y evaluación de cambios.', sectionHint: 'Rama 1.1', highlight: '1.1.1.A01' },
      { docId: '5439490', docCode: 'Riesgos', label: 'R01, R02 y R03', detail: 'Demora firma Acta (8), falta de feedback del Sponsor (6) y subregistro de riesgos (9).', sectionHint: '3. Registro de riesgos', highlight: 'R03' },
      { docId: '5373967', docCode: 'Tiempo', label: '60 h base + 11 h riesgo (71 h)', detail: 'Dedicación de JV y equipo en 6 quincenas + planes de contingencia R01–R03.', sectionHint: 'Rama 1.1', highlight: '1.1.1' },
      { docId: '6127627', docCode: 'Costo', label: 'US$ 735 + US$ 58,50 reserva', detail: 'JV a US$ 15/h y desarrolladores a US$ 10/h; presupuesto total US$ 793,50.', sectionHint: 'Rama 1.1', highlight: 'US$ 735' },
      { docId: '19398657', docCode: 'Adquisiciones', label: 'Jira, Confluence e Impresión', detail: 'OC-05/06 impresión de Actas en campus y OC-07 plan gratuito Atlassian.', sectionHint: 'Compra del producto', highlight: 'OC-05' },
    ],
    governance: [
      { docId: '19759105', docCode: 'Cambios', label: 'Comité y Proceso de Cambios', detail: 'Roles (Sponsor, Comité, PM, MA, VN), umbral 10% y contingencia urgente.', sectionHint: 'PLAN DE GESTIÓN DE CAMBIOS', highlight: 'Comité de Control de Cambios' },
      { docId: '21463042', docCode: 'ISII-011', label: 'Competencias y Plan de Mejora (B04 → A04 + A13)', detail: 'Matriz 4 pilares (20 brechas), Plan A01–A09 (15 h / US$ 165), eficacia y reevaluación v1.1 (X2 en JV).', sectionHint: 'Matriz de competencias del equipo', highlight: 'B04' },
      { docId: '23396353', docCode: 'Desempeño 360°', label: 'Evaluación JV (4,52) y PMO (4,17)', detail: 'Informes 5/5 y control presupuestario 5/5; foco en delegar carga técnica.', sectionHint: '1. Julio Villegas', highlight: 'Julio Villegas' },
    ],
  },
  {
    id: '1.2',
    code: 'Rama 1.2',
    title: 'Requisitos y Especificación',
    hoursBase: 55,
    hoursRisk: 4,
    costBase: 'US$ 575',
    costReserve: 'US$ 12',
    budget: 'US$ 587',
    owner: 'Matías Aspilcueta / Valentín Nolasco',
    pdts: [
      { code: '1.2.1', name: 'Especificación de Requisitos (SRS / DRP)', hours: '45 h', dates: '29/08 – 04/09' },
      { code: '1.2.2', name: 'Matriz de Trazabilidad', hours: '10 h', dates: '29/08 – 04/09 (SS)' },
    ],
    origin: [
      { docId: '360455', docCode: 'TP2 · Acta', label: 'Requisitos de Alto Nivel y Hito H1', detail: 'Validación formal del SRS al 04/09/2026 con plazo de 5 días hábiles del Sponsor.', sectionHint: '7: Requisitos de Alto Nivel', highlight: 'Requisitos Funcionales' },
      { docId: '426002', docCode: 'TP2 Bis', label: 'Relevamiento con Interesados', detail: 'MA y VN relevan con Sponsor y docentes en Discord/presencial + whiteboard.', sectionHint: 'Comunicaciones', highlight: 'Relevamiento y validación' },
      { docId: '262361', docCode: 'TP3 · SRS', label: '49 Requisitos (BR, StR, RS, RC)', detail: '6 BR, 13 StR, 16 RS, 3 RTP, 4 RP y 7 RC/CA bajo estándar ISO 29148.', sectionHint: '1. Requisitos del Negocio', highlight: 'BR-01.1' },
      { docId: '851972', docCode: 'TP4 · Alcance', label: 'Alcance y Exclusiones', detail: 'Traduce los requisitos del TP3 en límites claros, criterios y exclusiones.', sectionHint: '2. Alcance', highlight: 'Criterios de Aceptación' },
    ],
    center: { docId: '1179649', docCode: 'TP5 · EDT', label: 'Diccionario EDT — Rama 1.2', sectionHint: '1.2.1 — ESPECIFICACIÓN DE REQUISITOS', highlight: '1.2.1' },
    planning: [
      { docId: '1835021', docCode: 'TP7 · Trazabilidad', label: 'Cobertura 100% (49/49)', detail: 'Mapea cada BR, StR y RS hacia su PDT de la EDT, diseño y caso de prueba.', sectionHint: 'Matriz de Trazabilidad', highlight: 'BR-01.1' },
      { docId: '4620289', docCode: 'TP8 · Actividades', label: '6 Actividades (1.2.1.A01..1.2.2.A03)', detail: 'Relevamiento, redacción SRS, validación H1 y armado/verificación de trazabilidad.', sectionHint: 'Rama 1.2', highlight: '1.2.1.A01' },
      { docId: '5439490', docCode: 'Riesgos', label: 'R09 — Requisitos sin PDT (Medio 6)', detail: 'Brecha de alcance si un requisito queda sin paquete asociado (4 h / US$ 40).', sectionHint: '3. Registro de riesgos', highlight: 'R09' },
      { docId: '5373967', docCode: 'Tiempo', label: '55 h base + 4 h riesgo (59 h)', detail: '45 h en SRS y 10 h en trazabilidad en paralelo (relación SS).', sectionHint: 'Rama 1.2', highlight: '1.2.1' },
      { docId: '6127627', docCode: 'Costo', label: 'US$ 575 + US$ 12 reserva', detail: 'Presupuesto total US$ 587; R09 aporta US$ 12 (30% × US$ 40).', sectionHint: 'Rama 1.2', highlight: 'US$ 575' },
    ],
    governance: [
      { docId: '21463042', docCode: 'ISII-011', label: 'Competencias y Plan de Mejora (H8 3/3 y B03)', detail: 'Matriz 4 pilares (redacción ISO 29148 cubierta en MA/VN/JV), Plan A01–A09 (15 h / US$ 165) y eficacia v1.1.', sectionHint: 'Matriz de competencias del equipo', highlight: 'H8' },
      { docId: '21495810', docCode: 'ISII-012', label: 'ISO/IEC 33000 — Nivel 2 Gestionado', detail: 'Evalúa el proceso de requisitos (PA 1.1=F, PA 2.1=L, PA 2.2=L) y plan hacia Nivel 3.', sectionHint: '4. Capacidad del proceso de requisitos', highlight: 'ISO/IEC 33000' },
      { docId: '21430276', docCode: 'Conocimiento', label: 'Lecciones LA-01, LA-02 y LA-03', detail: 'Corrige 8 requisitos omitidos (PR-01), RS sin solicitud de cambio y meta <5 s (PR-03).', sectionHint: '11. Lecciones aprendidas', highlight: 'LA-01' },
    ],
  },
  {
    id: '1.3',
    code: 'Rama 1.3',
    title: 'Diseño de Arquitectura e Interfaz',
    hoursBase: 65,
    hoursRisk: 8,
    costBase: 'US$ 725',
    costReserve: 'US$ 30',
    budget: 'US$ 755',
    owner: 'Julio Villegas / Francisco Blason / Matías Aspilcueta',
    pdts: [
      { code: '1.3.1', name: 'Arquitectura Técnica y Diagramas UML', hours: '30 h', dates: '05/09 – 18/09' },
      { code: '1.3.2', name: 'Modelo Entidad-Relación y Scripts BD', hours: '20 h', dates: '05/09 – 18/09' },
      { code: '1.3.3', name: 'Prototipos UI/UX', hours: '15 h', dates: '05/09 – 18/09' },
    ],
    origin: [
      { docId: '360455', docCode: 'TP2 · Acta', label: 'Hito H2: Diseño (18/09/2026)', detail: 'Aprobación formal de arquitectura, modelo ER y prototipos antes del desarrollo.', sectionHint: '10: Resumen del Cronograma', highlight: 'H2: Diseño' },
      { docId: '262361', docCode: 'TP3 · SRS', label: 'StR-12 Modularidad y RNF Rendimiento', detail: 'Arquitectura en capas sin dependencia única, 300 req/min y reportes <5 s.', sectionHint: 'd) Equipo de desarrollo', highlight: 'StR-12' },
      { docId: '851972', docCode: 'TP4 · Alcance', label: 'Entregables y Restricciones Técnicas', detail: 'Capas (controladores, servicios, repositorios), scripts .sql PostgreSQL y timestamp servidor.', sectionHint: '7. Restricciones Técnicas', highlight: '300 peticiones' },
    ],
    center: { docId: '1179649', docCode: 'TP5 · EDT', label: 'Diccionario EDT — Rama 1.3', sectionHint: '1.3.1 — ARQUITECTURA TÉCNICA', highlight: '1.3.1' },
    planning: [
      { docId: '1835021', docCode: 'TP7 · Trazabilidad', label: 'Diseño del Producto en Matriz', detail: 'Asocia cada RS con Arquitectura JWT/Capas, API Geofencing, Modelo ER y Wireframes.', sectionHint: 'Matriz de Trazabilidad', highlight: 'StR-12' },
      { docId: '4620289', docCode: 'TP8 · Actividades', label: '9 Actividades (1.3.1.A01..1.3.3.A03)', detail: 'Patrones Express/Tailwind/PostgreSQL, UML, schema/seeds 3FN y validación UI con docente.', sectionHint: 'Rama 1.3', highlight: '1.3.1.A01' },
      { docId: '5439490', docCode: 'Riesgos', label: 'R10 (VPS Picos) y R11 (UI Docente)', detail: 'R10 Medio 8 (pool/caché si no aguanta KVM 1) y R11 Medio 6 (prototipo confuso).', sectionHint: '3. Registro de riesgos', highlight: 'R10' },
      { docId: '5373967', docCode: 'Tiempo', label: '65 h base + 8 h riesgo (73 h)', detail: '30 h arquitectura + 20 h ER/SQL + 15 h UI/UX; 4 h contingencia R10 y 4 h R11.', sectionHint: 'Rama 1.3', highlight: '1.3.1' },
      { docId: '6127627', docCode: 'Costo', label: 'US$ 725 + US$ 30 reserva', detail: 'Presupuesto total US$ 755; R10 aporta US$ 18 y R11 aporta US$ 12.', sectionHint: 'Rama 1.3', highlight: 'US$ 725' },
      { docId: '19398657', docCode: 'Adquisiciones', label: 'draw.io, Figma y Stack Open Source', detail: 'Sin licencias comerciales (BR-05): PostgreSQL, Node/Express, Tailwind, draw.io y Figma.', sectionHint: 'Decisión de hacer o comprar', highlight: 'draw.io' },
    ],
    governance: [
      { docId: '21463042', docCode: 'ISII-011', label: 'Competencias y Plan de Mejora (H2/H3 y B07)', detail: 'Matriz 4 pilares (arquitectura/SQL cubiertos, B07 índices apoyado en 1.3.2), Plan A01–A09 y eficacia v1.1.', sectionHint: 'Matriz de competencias del equipo', highlight: 'H2' },
      { docId: '21495810', docCode: 'ISII-012', label: 'ISO 25010: Mantenibilidad y Eficiencia', detail: 'Modularidad en capas, pruebas de integridad de BD y operación en VPS de 1 vCPU / 4 GB.', sectionHint: '1. Calidad del producto', highlight: 'Mantenibilidad' },
      { docId: '21430276', docCode: 'Conocimiento', label: 'Versionado de Código y Base de Datos', detail: 'Sección 10: migraciones numeradas (001_...sql) y control Git con etiquetas v1.0/v1.1.', sectionHint: '10. Control de versiones por nivel', highlight: 'Base de datos' },
    ],
  },
  {
    id: '1.4',
    code: 'Rama 1.4',
    title: 'Desarrollo Core y Avanzado',
    hoursBase: 205,
    hoursRisk: 48,
    costBase: 'US$ 2.070',
    costReserve: 'US$ 225,50',
    budget: 'US$ 2.295,50',
    owner: 'Equipo Completo (FB, MA, VN, JV)',
    pdts: [
      { code: '1.4.1', name: 'Módulo de Usuarios y Roles (RBAC)', hours: '40 h', dates: '19/09 – 09/10' },
      { code: '1.4.2', name: 'Módulo de Fichado QR y Geofencing', hours: '85 h', dates: '19/09 – 09/10' },
      { code: '1.4.3', name: 'Módulo de Contingencia Manual', hours: '20 h', dates: '19/09 – 09/10' },
      { code: '1.4.4', name: 'Módulo de Justificaciones (Ley 25.326)', hours: '35 h', dates: '10/10 – 27/10' },
      { code: '1.4.5', name: 'Módulo de Reportes y Notificaciones', hours: '25 h', dates: '10/10 – 27/10' },
    ],
    origin: [
      { docId: '360455', docCode: 'TP2 · Acta', label: 'Anti-Spoofing y Hitos H3 / H4', detail: 'Core (09/10): roles, QR+GPS y manual; Avanzado (30/10): justificaciones, reportes y alertas.', sectionHint: '4: Restricciones del proyecto', highlight: 'Anti-Spoofing' },
      { docId: '262361', docCode: 'TP3 · SRS', label: 'Requisitos de Solución RS-01 a RS-16', detail: 'QR 10s, GPS 100m+50m, aislamiento, latencia 30s, NFC backend, manual, Ley 25.326 y reportes <5s.', sectionHint: '3. Requisitos de la Solución', highlight: 'RS-01' },
      { docId: '851972', docCode: 'TP4 · Alcance', label: 'Los 5 Módulos del Producto', detail: 'Define cada módulo funcional entregable y la compatibilidad QR en UAT (NFC diferido a v1.1).', sectionHint: '2. Alcance', highlight: 'Módulo de Fichado' },
    ],
    center: { docId: '1179649', docCode: 'TP5 · EDT', label: 'Diccionario EDT — Rama 1.4 (205 h)', sectionHint: '1.4.1 — MÓDULO DE USUARIOS Y ROLES', highlight: '1.4.2' },
    planning: [
      { docId: '1835021', docCode: 'TP7 · Trazabilidad', label: 'Trazabilidad RS-01 a RS-16 → 1.4.x', detail: 'Cada requisito funcional apunta a su módulo 1.4.1..1.4.5 y a su prueba específica.', sectionHint: 'Matriz de Trazabilidad', highlight: 'RS-02' },
      { docId: '4620289', docCode: 'TP8 · Actividades', label: '14 Actividades (1.4.1.A01..1.4.5.A03)', detail: 'Incluye API Geofencing (US$ 350, la más cara), Anti-spoofing, Archivo seguro y SQL optimizado.', sectionHint: 'Rama 1.4', highlight: '1.4.2.A02' },
      { docId: '5439490', docCode: 'Riesgos', label: 'R04, R05 (Muy Alto 16), R06, R07, R08', detail: 'Concentra el riesgo más crítico (R05 GPS) y 48 h potenciales de resolución.', sectionHint: '3. Registro de riesgos', highlight: 'R05' },
      { docId: '5373967', docCode: 'Tiempo', label: '205 h base + 48 h riesgo (253 h)', detail: '44% del esfuerzo total; picos en H3 (hasta 2,5 h/día) y planes de contingencia R04–R08.', sectionHint: 'Rama 1.4', highlight: '1.4.2 Módulo Fichado QR' },
      { docId: '6127627', docCode: 'Costo', label: 'US$ 2.070 + US$ 225,50 reserva', detail: 'Presupuesto US$ 2.295,50; R05 aporta US$ 112 y R08 incluye US$ 5 de upgrade VPS.', sectionHint: 'Rama 1.4', highlight: 'US$ 2.070' },
    ],
    governance: [
      { docId: '19759105', docCode: 'Cambios', label: 'Conservación de Código y Contingencias', detail: 'Cambios de código en ramas + PR revisado + rollback; R05 se activa como acción correctiva.', sectionHint: 'PLAN DE GESTIÓN DE CAMBIOS', highlight: 'CAMBIOS IMPORTANTES' },
      { docId: '21463042', docCode: 'ISII-011', label: 'Competencias y Plan de Mejora (B01, B03, B07)', detail: 'Matriz 4 pilares, Plan A01+A10 (GPS 20/20), A03 (24/24 OWASP/Ley 25.326), A07 (8,2s → 2,9s) y eficacia v1.1.', sectionHint: 'Matriz de competencias del equipo', highlight: 'A01' },
      { docId: '21495810', docCode: 'ISII-012', label: 'ISO 25010: 8/9 Características', detail: 'Adecuación funcional, desempeño, compatibilidad, usabilidad, fiabilidad y seguridad.', sectionHint: '1. Calidad del producto', highlight: 'Autenticidad' },
      { docId: '21430276', docCode: 'Conocimiento', label: 'Marco Legal y Datos Sensibles (Sec. 15-16)', detail: 'Ley 25.326, Res. AAIP 47/2018 y resguardo de certificados médicos en 1.4.4.A03.', sectionHint: '16. Manejo de información sensible', highlight: 'Sensible' },
      { docId: '23396353', docCode: 'Desempeño 360°', label: 'Evidencia Técnica de FB, MA y VN', detail: 'Prueba de campo 20/20, 24/24 accesos cruzados y optimización SQL verificados.', sectionHint: 'B. Verificación del aprendizaje', highlight: '20 de 20' },
    ],
  },
  {
    id: '1.5',
    code: 'Rama 1.5',
    title: 'Aseguramiento de Calidad y Pruebas',
    hoursBase: 50,
    hoursRisk: 18,
    costBase: 'US$ 535',
    costReserve: 'US$ 79',
    budget: 'US$ 614',
    owner: 'Valentín Nolasco (QA / Inspector de Calidad)',
    pdts: [
      { code: '1.5.1', name: 'Plan e Informes de QA (Carga y Seguridad)', hours: '20 h', dates: '10/10 – 30/10' },
      { code: '1.5.2', name: 'Pruebas de Aceptación del Cliente (UAT)', hours: '20 h', dates: '31/10 – 06/11' },
      { code: '1.5.3', name: 'Registro de Corrección de Bugs', hours: '10 h', dates: '31/10 – 06/11' },
    ],
    origin: [
      { docId: '360455', docCode: 'TP2 · Acta', label: 'Hito H5 (06/11) y Error Crítico', detail: 'UAT condiciona producción; 0 errores críticos (impide fichar o compromete datos).', sectionHint: '13: Requisitos de Aprobación', highlight: 'Error Crítico' },
      { docId: '426002', docCode: 'TP2 Bis', label: 'Coordinación de Prueba Piloto UAT', detail: 'Presentación presencial en aula UNViMe con 30 alumnos, 5 docentes y encuesta SUS.', sectionHint: 'Comunicaciones', highlight: '1.5.2' },
      { docId: '262361', docCode: 'TP3 · SRS', label: 'Calidad RC-01..04, RTP-01 y CA-01', detail: 'Error <1% (500 reg.), 0 fraudes GPS/QR, 0 incidentes Ley 25.326, SUS >=70 (85%).', sectionHint: '6. Requisitos de Calidad', highlight: 'RC-01' },
      { docId: '851972', docCode: 'TP4 · Alcance', label: 'Criterios Cuantitativos de UAT', detail: 'Shadow testing paralelo, reducción 70% de tiempo (5 min → <1,5 min) y SUS >=70.', sectionHint: '4. Criterios de Aceptación', highlight: 'SUS' },
    ],
    center: { docId: '1179649', docCode: 'TP5 · EDT', label: 'Diccionario EDT — Rama 1.5 (50 h)', sectionHint: '1.5.1 — PLAN E INFORMES DE QA', highlight: '1.5.1' },
    planning: [
      { docId: '1835021', docCode: 'TP7 · Trazabilidad', label: 'Estrategias y Escenarios de Prueba', detail: 'JMeter 300 req/min, throttling 3G, acceso cruzado, auditoría inmutable y SUS.', sectionHint: 'Matriz de Trazabilidad', highlight: 'RTP-01' },
      { docId: '4620289', docCode: 'TP8 · Actividades', label: '9 Actividades (1.5.1.A01..1.5.3.A03)', detail: 'Plan QA, unitarias/integración, carga/seguridad, piloto en aula, SUS y cierre de bugs.', sectionHint: 'Rama 1.5', highlight: '1.5.1.A01' },
      { docId: '5439490', docCode: 'Riesgos', label: 'R12 (Alto 12), R13 y R14', detail: 'Detección tardía de errores críticos (12), baja participación UAT (9) y bugs fin UAT (8).', sectionHint: '3. Registro de riesgos', highlight: 'R12' },
      { docId: '5373967', docCode: 'Tiempo', label: '50 h base + 18 h riesgo (68 h)', detail: 'QA en paralelo con H4 (10/10–30/10) y UAT + cierre de bugs en semana 11.', sectionHint: 'Rama 1.5', highlight: '1.5.1' },
      { docId: '6127627', docCode: 'Costo', label: 'US$ 535 + US$ 79 reserva', detail: 'Presupuesto US$ 614; R12 aporta US$ 40, R13 US$ 15 y R14 US$ 24.', sectionHint: 'Rama 1.5', highlight: 'US$ 535' },
      { docId: '19398657', docCode: 'Adquisiciones', label: 'Apache JMeter y Google Forms', detail: 'Software libre y gratuito para pruebas de carga y encuesta SUS (US$ 0).', sectionHint: 'Costo estimado', highlight: 'JMeter' },
    ],
    governance: [
      { docId: '19759105', docCode: 'Cambios', label: 'Rol Inspector de Calidad (VN)', detail: 'VN tiene autoridad para aprobar reparaciones de defectos que no modifican alcance.', sectionHint: 'PLAN DE GESTIÓN DE CAMBIOS', highlight: 'Inspector de Calidad' },
      { docId: '21463042', docCode: 'ISII-011', label: 'Competencias y Plan de Mejora (B02, B06, B09)', detail: 'Matriz equipo + docentes, Plan A02 (JMeter 1,4 s), A06 (protocolo SUS), A09 (5/5 docentes) y eficacia v1.1.', sectionHint: 'Matriz de competencias del equipo', highlight: 'A02' },
      { docId: '23396353', docCode: 'Desempeño 360°', label: 'Desempeño de VN en QA y UAT', detail: 'Desempeño laboral 4,67 por pares; acuerdo de liderar decisiones QA en UAT (SUS 78).', sectionHint: '4. Valentín Nolasco', highlight: 'Valentín Nolasco' },
    ],
  },
  {
    id: '1.6',
    code: 'Rama 1.6',
    title: 'Despliegue y Cierre del Proyecto',
    hoursBase: 30,
    hoursRisk: 8,
    costBase: 'US$ 375',
    costReserve: 'US$ 27',
    budget: 'US$ 402',
    owner: 'Julio Villegas / Francisco Blason / Matías Aspilcueta',
    pdts: [
      { code: '1.6.1', name: 'Infraestructura de Producción (VPS + DB)', hours: '12 h', dates: '07/11 – 10/11' },
      { code: '1.6.2', name: 'Manuales de Operación (Usuario y Admin)', hours: '8 h', dates: '07/11 – 10/11' },
      { code: '1.6.3', name: 'Transferencia y Firma Acta Definitiva', hours: '10 h', dates: '11/11 – 13/11' },
    ],
    origin: [
      { docId: '360455', docCode: 'TP2 · Acta', label: 'Hito H6 (13/11), Infra y Salida', detail: 'Firma Acta Definitiva 13/11 (15/11 límite admin), VPS KVM 1 + .com.ar y 99% uptime.', sectionHint: '11: Recursos Financieros', highlight: 'Hostinger KVM 1' },
      { docId: '426002', docCode: 'TP2 Bis', label: 'Entrega y Firma de Cierre (1.6.3)', detail: 'Reunión presencial con Lic. Matías Muñoz para aceptación final del sistema.', sectionHint: 'Comunicaciones', highlight: '1.6.3' },
      { docId: '262361', docCode: 'TP3 · SRS', label: 'Transición RTP-02/03, RS-08 y CA-02/03', detail: 'Manuales, traspaso del rol Admin (StR-13), 99% uptime 72 h, Informe Final y Acta.', sectionHint: '4. Requisitos de Transición', highlight: 'RTP-02' },
    ],
    center: { docId: '1179649', docCode: 'TP5 · EDT', label: 'Diccionario EDT — Rama 1.6 (30 h)', sectionHint: '1.6.1 — CONFIGURACIÓN E INFRAESTRUCTURA', highlight: '1.6.1' },
    planning: [
      { docId: '1835021', docCode: 'TP7 · Trazabilidad', label: 'Trazabilidad Cierre (RS-08, CA-02/03)', detail: 'Vincula disponibilidad 99%, manuales, traspaso de credenciales y firma H6.', sectionHint: 'Matriz de Trazabilidad', highlight: 'RTP-02' },
      { docId: '4620289', docCode: 'TP8 · Actividades', label: '9 Actividades (1.6.1.A01..1.6.3.A03)', detail: 'VPS, PostgreSQL, SSL/DNS, manuales usuario/admin, traspaso, informe final y Acta.', sectionHint: 'Rama 1.6', highlight: '1.6.1.A01' },
      { docId: '5439490', docCode: 'Riesgos', label: 'R15, R16, R17 + Riesgos Post-H6', detail: 'DNS/SSL (6), manual (4), docs finales (8) + caída VPS, dominio y baja de admin post-H6.', sectionHint: '5. Riesgos de operación', highlight: 'R15' },
      { docId: '5373967', docCode: 'Tiempo', label: '30 h base + 8 h riesgo (38 h)', detail: '72 h de uptime verificado entre el 10/11 y la firma definitiva del 13/11.', sectionHint: 'Rama 1.6', highlight: '1.6.1' },
      { docId: '6127627', docCode: 'Costo', label: 'US$ 375 + US$ 27 + Infra (~US$ 15–20)', detail: 'Sección 8 explicita VPS Hostinger (~US$ 4,99/mes) y dominio .com.ar (~US$ 10–15/año).', sectionHint: '8. Otros costos', highlight: 'OC-01' },
      { docId: '19398657', docCode: 'Adquisiciones', label: 'Hostinger (4,50) y NIC Argentina', detail: 'Comparación ponderada vs DonWeb/DO, OC-01/OC-02 y traspaso de titularidad el 13/11.', sectionHint: 'Hosting VPS: comparación ponderada', highlight: 'Hostinger' },
    ],
    governance: [
      { docId: '21463042', docCode: 'ISII-011', label: 'Competencias y Plan de Mejora (B05 y B08)', detail: 'Matriz equipo + Admin externo, Plan A05 (ensayo VM 3h10m), A08 (traspaso Admin), A11/A12 y eficacia v1.1.', sectionHint: 'Matriz de competencias del equipo', highlight: 'A05' },
      { docId: '21495810', docCode: 'ISII-012', label: 'ISO 12207 Transición + ISO 20000-1', detail: 'Detecta brechas post-H6: SLA, incidentes, continuidad/backup y dueño técnico.', sectionHint: '3. Procesos de Transición', highlight: 'Transición del software' },
      { docId: '21430276', docCode: 'Conocimiento', label: 'Transferencia Repo, Wiki y Credenciales', detail: 'Secciones 8 y 16: traspaso formal de AsistenciaQR.wiki y credenciales confidenciales.', sectionHint: '8. Transferencia al cierre', highlight: 'Transferencia' },
    ],
  },
];

const outPath = path.join(OUT_DIR, 'data.js');
const jsContent = `// Generado automáticamente desde los 18 documentos vivos de Confluence (SAU UNViMe)
window.SAU_GENERATED_AT = ${JSON.stringify(new Date().toISOString())};
window.SAU_DOCS = ${JSON.stringify(docs)};
window.SAU_FLOWS = ${JSON.stringify(flows)};
window.SAU_EDT_BRANCHES = ${JSON.stringify(edtBranches)};
`;

fs.writeFileSync(outPath, jsContent, 'utf8');
console.log(`OK: ${docs.length} documentos y ${flows.length} secuencias exportados a ${outPath} (${Math.round(jsContent.length / 1024)} KB)`);
