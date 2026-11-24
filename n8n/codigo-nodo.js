// Generado por npm run build:n8n. Editá solamente CONFIG.
const CONFIG = {
  "negocio": "Mi negocio",
  "datosPago": "BROU, cuenta 000000000-00000, a nombre de Mi negocio",
  "emailDuenio": "duenio@example.com",
  "etapas": [
    {
      "id": "previo",
      "desde": -3
    },
    {
      "id": "vencido",
      "desde": 1
    },
    {
      "id": "aviso2",
      "desde": 7
    },
    {
      "id": "aviso3",
      "desde": 15
    }
  ],
  "diasAlertaHumano": 30,
  "diasHabiles": [
    1,
    2,
    3,
    4,
    5
  ],
  "feriados": [
    "2026-01-01",
    "2026-05-01",
    "2026-07-18",
    "2026-08-25",
    "2026-12-25",
    "2027-01-01",
    "2027-05-01",
    "2027-07-18",
    "2027-08-25",
    "2027-12-25"
  ],
  "canales": {
    "email": true,
    "whatsapp": false
  },
  "agruparPorDeudor": false
};

"use strict";
var CobranzaRaon = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // n8n/adaptador.ts
  var adaptador_exports = {};
  __export(adaptador_exports, {
    ejecutarN8n: () => ejecutarN8n
  });

  // lib/fechas/index.ts
  var FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
  function esFechaISO(fecha) {
    if (!FECHA_ISO.test(fecha)) return false;
    const [anio, mes, dia] = fecha.split("-").map(Number);
    const valor2 = new Date(Date.UTC(anio, mes - 1, dia));
    return valor2.getUTCFullYear() === anio && valor2.getUTCMonth() === mes - 1 && valor2.getUTCDate() === dia;
  }
  function diaSemana(fecha) {
    validarFecha(fecha);
    const [anio, mes, dia] = fecha.split("-").map(Number);
    const domingoCero = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
    return domingoCero === 0 ? 7 : domingoCero;
  }
  function esDiaHabil(fecha, diasHabiles, feriados) {
    return diasHabiles.includes(diaSemana(fecha)) && !feriados.includes(fecha);
  }
  function diferenciaDias(fecha, referencia) {
    validarFecha(fecha);
    validarFecha(referencia);
    return (aMilisegundos(fecha) - aMilisegundos(referencia)) / 864e5;
  }
  function aMilisegundos(fecha) {
    const [anio, mes, dia] = fecha.split("-").map(Number);
    return Date.UTC(anio, mes - 1, dia);
  }
  function validarFecha(fecha) {
    if (!esFechaISO(fecha)) throw new Error(`Fecha inv\xE1lida: ${fecha}`);
  }

  // lib/orden.ts
  function compararTexto(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  // lib/importar/index.ts
  var monedas = /* @__PURE__ */ new Set(["UYU", "USD", "ARS", "EUR"]);
  var sinonimos = {
    id: ["id"],
    nombre: ["cliente", "nombre", "deudor"],
    email: ["email", "mail", "correo"],
    telefono: ["telefono", "celular", "whatsapp"],
    concepto: ["concepto", "detalle"],
    monto: ["monto", "importe"],
    moneda: ["moneda"],
    vencimiento: ["vencimiento", "fechadevencimiento"],
    estado: ["estado"],
    consentimiento: ["consentimientowhatsapp"],
    ultimoAviso: ["ultimoaviso"]
  };
  function importarFilas(entrada) {
    const errores = [];
    const advertencias = [];
    const deudoresPorClave = /* @__PURE__ */ new Map();
    const deudasPorId = /* @__PURE__ */ new Map();
    let filasImportadas = 0;
    entrada.forEach((desconocida, indice) => {
      const numeroFila = indice + 2;
      if (!esRegistro(desconocida)) {
        errores.push({ fila: numeroFila, motivo: "La fila no tiene un formato v\xE1lido" });
        return;
      }
      try {
        const fila = normalizarClaves(desconocida);
        const id = requerido(fila, sinonimos.id, "id");
        const nombre = requerido(fila, sinonimos.nombre, "cliente/nombre/deudor");
        const concepto = requerido(fila, sinonimos.concepto, "concepto/detalle");
        const email = opcional(fila, sinonimos.email)?.toLowerCase();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email inv\xE1lido");
        const telefonoCrudo = opcional(fila, sinonimos.telefono);
        const telefono = telefonoCrudo ? normalizarTelefono(telefonoCrudo) : void 0;
        const moneda = normalizarMoneda(opcional(fila, sinonimos.moneda) ?? "UYU");
        const centavos = normalizarMonto(valor(fila, sinonimos.monto));
        const vencimiento = normalizarFecha(valor(fila, sinonimos.vencimiento));
        const estado = normalizarEstado(opcional(fila, sinonimos.estado) ?? "pendiente");
        const ultimaEtapa = normalizarEtapa(opcional(fila, sinonimos.ultimoAviso));
        const consentimiento = normalizarBooleano(opcional(fila, sinonimos.consentimiento));
        const clave = email ? `email:${email}` : telefono ? `tel:${telefono}` : `nombre:${normalizarTexto(nombre)}`;
        const deudorId = `deudor-${hashCorto(clave)}`;
        const anterior = deudoresPorClave.get(clave);
        deudoresPorClave.set(clave, {
          id: deudorId,
          nombre,
          ...email ?? anterior?.email ? { email: email ?? anterior?.email } : {},
          ...telefono ?? anterior?.telefono ? { telefono: telefono ?? anterior?.telefono } : {},
          whatsappConsentimiento: Boolean(consentimiento || anterior?.whatsappConsentimiento),
          pausado: anterior?.pausado ?? false
        });
        deudasPorId.set(id, {
          id,
          idExterno: id,
          deudorId,
          concepto,
          centavos,
          moneda,
          vencimiento,
          estado,
          ultimaEtapa
        });
        if (!email && !telefono) {
          advertencias.push({ fila: numeroFila, motivo: "El deudor no tiene email ni tel\xE9fono" });
        }
        if (telefono && !consentimiento) {
          advertencias.push({ fila: numeroFila, motivo: "WhatsApp sin consentimiento registrado" });
        }
        filasImportadas += 1;
      } catch (error) {
        errores.push({
          fila: numeroFila,
          motivo: error instanceof Error ? error.message : "Error de importaci\xF3n"
        });
      }
    });
    return {
      deudores: [...deudoresPorClave.values()].sort((a, b) => compararTexto(a.id, b.id)),
      deudas: [...deudasPorId.values()].sort((a, b) => compararTexto(a.id, b.id)),
      filasImportadas,
      errores,
      advertencias
    };
  }
  function normalizarMonto(entrada) {
    if (typeof entrada === "number") {
      if (!Number.isFinite(entrada)) throw new Error("Monto inv\xE1lido");
      return aCentavos(entrada);
    }
    if (typeof entrada !== "string" || !entrada.trim()) throw new Error("Falta monto/importe");
    let limpio = entrada.replace(/[^\d,.-]/g, "");
    if (!limpio || limpio === "-") throw new Error("Monto inv\xE1lido");
    const ultimaComa = limpio.lastIndexOf(",");
    const ultimoPunto = limpio.lastIndexOf(".");
    if (ultimaComa >= 0 && ultimoPunto >= 0) {
      const decimal = ultimaComa > ultimoPunto ? "," : ".";
      const miles = decimal === "," ? "." : ",";
      limpio = normalizarSeparadores(limpio.replaceAll(miles, ""), decimal);
    } else {
      const separador = ultimaComa >= 0 ? "," : ultimoPunto >= 0 ? "." : null;
      if (separador) {
        const partes = limpio.split(separador);
        const pareceDecimal = partes.at(-1)?.length !== 3;
        limpio = pareceDecimal ? normalizarSeparadores(limpio, separador) : limpio.replaceAll(separador, "");
      }
    }
    const numero = Number(limpio);
    if (!Number.isFinite(numero)) throw new Error("Monto inv\xE1lido");
    return aCentavos(numero);
  }
  function normalizarFecha(entrada) {
    if (entrada instanceof Date && !Number.isNaN(entrada.getTime())) {
      return `${entrada.getUTCFullYear()}-${dos(entrada.getUTCMonth() + 1)}-${dos(entrada.getUTCDate())}`;
    }
    if (typeof entrada === "number" && Number.isFinite(entrada)) {
      const fecha = new Date(Date.UTC(1899, 11, 30) + Math.round(entrada) * 864e5);
      return `${fecha.getUTCFullYear()}-${dos(fecha.getUTCMonth() + 1)}-${dos(fecha.getUTCDate())}`;
    }
    if (typeof entrada !== "string") throw new Error("Falta vencimiento");
    const texto = entrada.trim();
    if (esFechaISO(texto)) return texto;
    const ddmmaa = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
    if (ddmmaa) {
      const fecha = `${ddmmaa[3]}-${dos(Number(ddmmaa[2]))}-${dos(Number(ddmmaa[1]))}`;
      if (esFechaISO(fecha)) return fecha;
    }
    throw new Error("Fecha de vencimiento inv\xE1lida");
  }
  function normalizarTelefono(entrada) {
    const tieneMas = entrada.trim().startsWith("+");
    let digitos = entrada.replace(/\D/g, "");
    if (digitos.startsWith("00")) digitos = digitos.slice(2);
    if (/^0\d{8}$/.test(digitos)) digitos = `598${digitos.slice(1)}`;
    if (!tieneMas && /^\d{8}$/.test(digitos)) digitos = `598${digitos}`;
    if (!tieneMas && /^598\d{8}$/.test(digitos)) return `+${digitos}`;
    if (digitos.length < 8 || digitos.length > 15) throw new Error("Tel\xE9fono inv\xE1lido");
    return `+${digitos}`;
  }
  function normalizarClaves(fila) {
    return Object.fromEntries(Object.entries(fila).map(([clave, dato]) => [normalizarTexto(clave), dato]));
  }
  function esRegistro(valor2) {
    return typeof valor2 === "object" && valor2 !== null && !Array.isArray(valor2);
  }
  function valor(fila, claves) {
    for (const clave of claves) if (fila[clave] !== void 0 && fila[clave] !== null && fila[clave] !== "") return fila[clave];
    return void 0;
  }
  function opcional(fila, claves) {
    const dato = valor(fila, claves);
    return dato === void 0 ? void 0 : String(dato).trim() || void 0;
  }
  function requerido(fila, claves, etiqueta) {
    const dato = opcional(fila, claves);
    if (!dato) throw new Error(`Falta ${etiqueta}`);
    return dato;
  }
  function normalizarTexto(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  function normalizarMoneda(entrada) {
    const moneda = entrada.trim().toUpperCase();
    if (!monedas.has(moneda)) throw new Error(`Moneda no admitida: ${entrada}`);
    return moneda;
  }
  function normalizarEstado(entrada) {
    const estado = normalizarTexto(entrada);
    if (estado === "pendiente") return "pendiente";
    if (["pago", "pagada", "pagado"].includes(estado)) return "pagada";
    if (["pausado", "pausada"].includes(estado)) return "pausada";
    if (estado === "pagoinformado") return "pago_informado";
    throw new Error(`Estado no admitido: ${entrada}`);
  }
  function normalizarEtapa(entrada) {
    if (!entrada) return null;
    const etapa = normalizarTexto(entrada);
    const equivalencias = {
      previo: "previo",
      vencido: "vencido",
      aviso1: "vencido",
      aviso2: "aviso2",
      aviso3: "aviso3",
      humano: "humano",
      gracias: "gracias"
    };
    if (!equivalencias[etapa]) throw new Error(`\xDAltimo aviso no admitido: ${entrada}`);
    return equivalencias[etapa];
  }
  function normalizarBooleano(entrada) {
    if (!entrada) return false;
    return ["si", "true", "1"].includes(normalizarTexto(entrada));
  }
  function aCentavos(numero) {
    const centavos = Math.round(numero * 100);
    if (!Number.isSafeInteger(centavos) || centavos < 0) throw new Error("Monto inv\xE1lido");
    return centavos;
  }
  function normalizarSeparadores(texto, separadorDecimal) {
    const posicion = texto.lastIndexOf(separadorDecimal);
    const entero = texto.slice(0, posicion).replaceAll(separadorDecimal, "");
    return `${entero}.${texto.slice(posicion + 1)}`;
  }
  function dos(numero) {
    return String(numero).padStart(2, "0");
  }
  function hashCorto(texto) {
    let hash = 2166136261;
    for (const caracter of texto) {
      hash ^= caracter.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  // lib/plantillas/index.ts
  var PIE = "\n\nSi ya pagaste, ignor\xE1 este mensaje.\n\nSaludos,\n{negocio}";
  var MARCADOR_ENLACE_OMITIDO = "\uE000ENLACE_OMITIDO_RAON\uE001";
  var plantillasPorDefecto = {
    previo: {
      asunto: "Recordatorio de vencimiento \u2014 {negocio}",
      cuerpo: "Hola {nombre}:\n\nTe recordamos que vence {detalle}.\n\nPod\xE9s pagar a: {datos_pago}\nVer tu estado de cuenta o avisarnos que ya pagaste: {enlace}{pie}",
      whatsapp: "cobranza_previo"
    },
    vencido: {
      asunto: "Pago vencido \u2014 {negocio}",
      cuerpo: "Hola {nombre}:\n\nVenci\xF3 {detalle}.\n\nPod\xE9s pagar a: {datos_pago}\nSi ya pagaste o quer\xE9s coordinar, avisanos ac\xE1: {enlace}{pie}",
      whatsapp: "cobranza_vencido"
    },
    aviso2: {
      asunto: "Pago pendiente \u2014 {negocio}",
      cuerpo: "Hola {nombre}:\n\nSeguimos teniendo pendiente {detalle}.\n\n\xBFTuviste alg\xFAn problema con el pago? Respond\xE9 este mensaje.\nTambi\xE9n pod\xE9s avisarnos ac\xE1: {enlace}{pie}",
      whatsapp: "cobranza_aviso2"
    },
    aviso3: {
      asunto: "Pago pendiente hace {dias} d\xEDas \u2014 {negocio}",
      cuerpo: "Hola {nombre}:\n\nTenemos pendiente {detalle}, con {dias} d\xEDas de atraso.\n\nTe pedimos regularizarlo esta semana.\nSi necesit\xE1s coordinar una fecha, avisanos ac\xE1: {enlace}\n\nPod\xE9s pagar a: {datos_pago}{pie}",
      whatsapp: "cobranza_aviso3"
    },
    gracias: {
      asunto: "Recibimos tu pago \u2014 {negocio}",
      cuerpo: "Hola {nombre}:\n\nRecibimos tu pago de {detalle}. \xA1Muchas gracias!\n\nSaludos,\n{negocio}",
      whatsapp: "cobranza_gracias"
    },
    humano: {
      asunto: "Llamar a {nombre}: {dias} d\xEDas de atraso",
      cuerpo: "{nombre} debe {detalle} ({dias} d\xEDas de atraso).\nTel\xE9fono: {telefono}\nEmail: {email}\n\nYa recibi\xF3 todos los avisos autom\xE1ticos. Desde ahora lo gestiona una persona.",
      whatsapp: ""
    }
  };
  function renderizarPlantilla(datos) {
    const plantilla = (datos.plantillas ?? plantillasPorDefecto)[datos.etapa];
    const dias = Math.max(...datos.deudas.map((deuda) => diferenciaDias(datos.hoy, deuda.vencimiento)));
    const requierePie = datos.etapa !== "gracias" && datos.etapa !== "humano";
    const pie = requierePie ? reemplazar(PIE, { negocio: datos.negocio }) : "";
    const variables = {
      nombre: datos.deudor.nombre,
      negocio: datos.negocio,
      detalle: detalleDeudas(datos.deudas),
      dias: String(dias),
      datos_pago: datos.datosPago,
      enlace: datos.enlace ?? MARCADOR_ENLACE_OMITIDO,
      telefono: datos.deudor.telefono ?? "Sin tel\xE9fono",
      email: datos.deudor.email ?? "Sin email",
      pie
    };
    let asunto = reemplazar(plantilla.asunto, {
      ...variables,
      enlace: datos.enlace ?? ""
    });
    let cuerpo = reemplazar(plantilla.cuerpo, variables);
    if (!datos.enlace) cuerpo = quitarLineasConMarcador(cuerpo, MARCADOR_ENLACE_OMITIDO);
    if (requierePie && !plantilla.cuerpo.includes("{pie}")) cuerpo += pie;
    asunto = limpiarEspacios(asunto);
    cuerpo = limpiarEspacios(cuerpo);
    return {
      asunto,
      cuerpo,
      html: textoAHtml(cuerpo),
      detalleWhatsapp: detalleWhatsapp(datos.deudas),
      plantillaWhatsapp: plantilla.whatsapp
    };
  }
  function formatearMonto(centavos, moneda) {
    if (!Number.isSafeInteger(centavos)) throw new Error("El monto debe ser un entero en centavos");
    const numero = new Intl.NumberFormat("es-UY", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(centavos / 100);
    const simbolo = { UYU: "$", USD: "US$", ARS: "AR$", EUR: "\u20AC" };
    return `${simbolo[moneda]} ${numero}`;
  }
  function formatearFecha(fecha) {
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
  }
  function detalleDeudas(deudas) {
    if (deudas.length === 1) return detalleSimple(deudas[0]);
    const lineas = deudas.slice().sort((a, b) => compararTexto(a.vencimiento, b.vencimiento) || compararTexto(a.id, b.id)).map((deuda) => `- ${detalleSimple(deuda)}`);
    const totales = totalPorMoneda(deudas).map(([moneda, centavos]) => formatearMonto(centavos, moneda)).join("; ");
    return `${lineas.join("\n")}
Total: ${totales}`;
  }
  function detalleWhatsapp(deudas) {
    if (deudas.length === 1) return detalleSimple(deudas[0]);
    const totales = totalPorMoneda(deudas).map(([moneda, centavos]) => formatearMonto(centavos, moneda)).join(" y ");
    return `${deudas.length} pagos pendientes por ${totales}`;
  }
  function detalleSimple(deuda) {
    return `${deuda.concepto} por ${formatearMonto(deuda.centavos, deuda.moneda)} (vencimiento ${formatearFecha(deuda.vencimiento)})`;
  }
  function totalPorMoneda(deudas) {
    const totales = /* @__PURE__ */ new Map();
    for (const deuda of deudas) totales.set(deuda.moneda, (totales.get(deuda.moneda) ?? 0) + deuda.centavos);
    return [...totales.entries()].sort(([a], [b]) => compararTexto(a, b));
  }
  function reemplazar(texto, variables) {
    return texto.replace(/\{([a-z_]+)\}/g, (original, clave) => variables[clave] ?? original);
  }
  function quitarLineasConMarcador(texto, marcador) {
    return texto.split("\n").filter((linea) => !linea.includes(marcador)).join("\n");
  }
  function limpiarEspacios(texto) {
    return texto.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function textoAHtml(texto) {
    const escapado = texto.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    return `<p>${escapado.replaceAll("\n\n", "</p><p>").replaceAll("\n", "<br>")}</p>`;
  }

  // lib/motor/index.ts
  var orden = {
    previo: 0,
    vencido: 1,
    aviso2: 2,
    aviso3: 3,
    humano: 4,
    gracias: 5
  };
  function calcularEnvios(entrada) {
    if (!esFechaISO(entrada.hoy)) throw new Error("hoy debe tener formato AAAA-MM-DD");
    if (!esDiaHabil(entrada.hoy, entrada.config.diasHabiles, entrada.config.feriados)) {
      return { envios: [], actualizaciones: [], advertencias: [] };
    }
    const deudores = new Map(entrada.deudores.map((deudor) => [deudor.id, deudor]));
    const advertencias = [];
    const candidatos = [];
    for (const deuda of entrada.deudas.slice().sort((a, b) => compararTexto(a.id, b.id))) {
      const deudor = deudores.get(deuda.deudorId);
      if (!deudor) {
        advertencias.push({ deudaId: deuda.id, motivo: "Deudor inexistente" });
        continue;
      }
      const etapa = siguienteEtapa(deuda, deudor, entrada.config, entrada.hoy);
      if (etapa) candidatos.push({ deudor, deuda, etapa });
    }
    const grupos = agruparCandidatos(candidatos, entrada.config.agruparPorDeudor);
    const envios = [];
    const actualizaciones = /* @__PURE__ */ new Map();
    for (const grupo of grupos) {
      const etapaMensaje = grupo.reduce(
        (mayor, actual) => orden[actual.etapa] > orden[mayor] ? actual.etapa : mayor,
        grupo[0].etapa
      );
      const deudor = grupo[0].deudor;
      const deudasDetalle = etapaMensaje === "humano" || etapaMensaje === "gracias" ? grupo.map(({ deuda }) => deuda) : entrada.deudas.filter(
        (deuda) => deuda.deudorId === deudor.id && deuda.estado === "pendiente"
      );
      const render = renderizarPlantilla({
        etapa: etapaMensaje,
        deudor,
        deudas: deudasDetalle,
        negocio: entrada.config.negocio,
        datosPago: entrada.config.datosPago,
        hoy: entrada.hoy,
        enlace: entrada.enlacePorDeudor?.(deudor.id),
        plantillas: entrada.plantillas
      });
      const canales = canalesPosibles(etapaMensaje, deudor, entrada.config);
      if (canales.length === 0) {
        advertencias.push({
          deudorId: deudor.id,
          ...grupo.length === 1 ? { deudaId: grupo[0].deuda.id } : {},
          motivo: "Sin email ni WhatsApp autorizado"
        });
        continue;
      }
      for (const canal of canales) {
        const para = etapaMensaje === "humano" ? entrada.config.emailDuenio : canal === "email" ? deudor.email : deudor.telefono;
        envios.push({
          deudorId: deudor.id,
          deudaIds: grupo.map(({ deuda }) => deuda.id).sort(),
          etapa: etapaMensaje,
          canal,
          para,
          ...canal === "email" ? { asunto: render.asunto, html: render.html } : {},
          cuerpo: render.cuerpo,
          ...canal === "whatsapp" ? {
            whatsapp: {
              plantilla: render.plantillaWhatsapp,
              variables: [
                deudor.nombre,
                render.detalleWhatsapp,
                entrada.config.datosPago,
                entrada.enlacePorDeudor?.(deudor.id) ?? ""
              ]
            }
          } : {},
          claves: grupo.map(({ deuda, etapa }) => `${deuda.id}:${etapa}:${canal}`).sort()
        });
      }
      for (const candidato of grupo) {
        actualizaciones.set(candidato.deuda.id, {
          deudaId: candidato.deuda.id,
          ultimaEtapa: candidato.etapa,
          fechaUltimaEtapa: entrada.hoy
        });
      }
    }
    return {
      envios: envios.sort(compararEnvios),
      actualizaciones: [...actualizaciones.values()].sort((a, b) => compararTexto(a.deudaId, b.deudaId)),
      advertencias: advertencias.sort(
        (a, b) => compararTexto(a.deudorId ?? "", b.deudorId ?? "") || compararTexto(a.deudaId ?? "", b.deudaId ?? "") || compararTexto(a.motivo, b.motivo)
      )
    };
  }
  function siguienteEtapa(deuda, deudor, config, hoy) {
    if (deuda.estado === "pagada") {
      return deuda.ultimaEtapa && deuda.ultimaEtapa !== "gracias" ? "gracias" : null;
    }
    if (deuda.estado === "pausada" || deuda.estado === "pago_informado" || deudor.pausado) return null;
    if (deuda.estado !== "pendiente") return null;
    const dias = diferenciaDias(hoy, deuda.vencimiento);
    if (dias >= config.diasAlertaHumano) return deuda.ultimaEtapa === "humano" ? null : "humano";
    const etapa = config.etapas.filter((candidata) => candidata.desde <= dias).sort((a, b) => b.desde - a.desde)[0]?.id;
    if (!etapa) return null;
    if (deuda.ultimaEtapa && orden[etapa] <= orden[deuda.ultimaEtapa]) return null;
    return etapa;
  }
  function agruparCandidatos(candidatos, agrupar) {
    const grupos = /* @__PURE__ */ new Map();
    for (const candidato of candidatos) {
      const individual = candidato.etapa === "gracias" || candidato.etapa === "humano";
      const clave = agrupar && !individual ? candidato.deudor.id : `${candidato.deudor.id}:${candidato.deuda.id}`;
      grupos.set(clave, [...grupos.get(clave) ?? [], candidato]);
    }
    return [...grupos.values()].sort((a, b) => {
      const porDeudor = compararTexto(a[0].deudor.id, b[0].deudor.id);
      if (porDeudor) return porDeudor;
      const etapaA = Math.max(...a.map((item) => orden[item.etapa]));
      const etapaB = Math.max(...b.map((item) => orden[item.etapa]));
      return etapaA - etapaB || compararTexto(a[0].deuda.id, b[0].deuda.id);
    });
  }
  function canalesPosibles(etapa, deudor, config) {
    if (etapa === "humano") return config.emailDuenio ? ["email"] : [];
    const canales = [];
    if (config.canales.email && deudor.email) canales.push("email");
    if (config.canales.whatsapp && deudor.telefono && deudor.whatsappConsentimiento) {
      canales.push("whatsapp");
    }
    return canales;
  }
  function compararEnvios(a, b) {
    return compararTexto(a.deudorId, b.deudorId) || orden[a.etapa] - orden[b.etapa] || compararTexto(a.canal, b.canal) || compararTexto(a.deudaIds.join(","), b.deudaIds.join(","));
  }

  // n8n/adaptador.ts
  function ejecutarN8n(filas, fecha, config) {
    const reporte = importarFilas(filas);
    if (reporte.errores.length > 0) {
      throw new Error(
        `Filas inv\xE1lidas: ${reporte.errores.map((error) => `${error.fila}: ${error.motivo}`).join("; ")}`
      );
    }
    const salida = calcularEnvios({
      deudores: reporte.deudores,
      deudas: reporte.deudas,
      config,
      hoy: fecha
    });
    return salida.envios.map((envio) => ({
      json: {
        id: envio.deudaIds.join(","),
        ids: envio.deudaIds,
        etapa: envio.etapa,
        canal: envio.canal,
        para: envio.para,
        asunto: envio.asunto ?? "",
        cuerpo: envio.cuerpo,
        fecha
      }
    }));
  }
  return __toCommonJS(adaptador_exports);
})();

const fecha = $now.setZone("America/Montevideo").toFormat("yyyy-MM-dd");
const filas = items.map((item) => item.json);
return CobranzaRaon.ejecutarN8n(filas, fecha, CONFIG);
