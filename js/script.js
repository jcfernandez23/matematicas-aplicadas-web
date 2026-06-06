document.addEventListener("DOMContentLoaded", () => {
    // ==========================================
    // UTILIDADES GENERALES
    // ==========================================
    const byId = (id) => document.getElementById(id);

    function cleanText(value) {
        return String(value ?? "").trim();
    }

    function escapeHTML(value) {
        return cleanText(value)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function formatNumber(value, decimals = 2) {
        const safe = Number.isFinite(value) ? value : 0;
        return new Intl.NumberFormat("es-BO", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(safe);
    }

    function formatBs(value, decimals = 2) {
        return `${formatNumber(value, decimals)} Bs`;
    }

    function mostrarResultado(elementoDOM, tipoClase, contenidoHTML) {
        if (!elementoDOM) return;

        elementoDOM.classList.remove("hidden", "success", "warning", "error", "animate");
        void elementoDOM.offsetWidth;
        elementoDOM.classList.add(tipoClase, "animate");
        elementoDOM.innerHTML = contenidoHTML;
        elementoDOM.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function ocultarResultado(elementoDOM) {
        if (!elementoDOM) return;
        elementoDOM.classList.add("hidden");
        elementoDOM.classList.remove("success", "warning", "error", "animate");
        elementoDOM.innerHTML = "";
    }

    function leerNumero(id, etiqueta, opciones = {}) {
        const input = byId(id);
        const raw = cleanText(input?.value);

        if (raw === "") {
            return { ok: false, error: `Completa el campo "${etiqueta}".` };
        }

        const normalizado = raw.replace(",", ".");
        const valor = Number(normalizado);

        if (!Number.isFinite(valor)) {
            return { ok: false, error: `"${etiqueta}" debe contener un valor numérico válido.` };
        }

        if (opciones.entero && !Number.isInteger(valor)) {
            return { ok: false, error: `"${etiqueta}" debe ser un número entero.` };
        }

        if (typeof opciones.min === "number" && valor < opciones.min) {
            return { ok: false, error: `"${etiqueta}" no puede ser menor que ${opciones.min}.` };
        }

        if (typeof opciones.max === "number" && valor > opciones.max) {
            return { ok: false, error: `"${etiqueta}" no puede ser mayor que ${opciones.max}.` };
        }

        return { ok: true, value: valor };
    }

    function leerGrupo(campos) {
        const salida = {};
        for (const campo of campos) {
            const resultado = leerNumero(campo.id, campo.label, campo.opts || {});
            if (!resultado.ok) return resultado;
            salida[campo.key] = resultado.value;
        }
        return { ok: true, values: salida };
    }

    function crearListaHTML(items) {
        const lis = items.map((item) => `<li>${item}</li>`).join("");
        return `<ul class="result-list">${lis}</ul>`;
    }

    // ==========================================
    // MENÚ MÓVIL + NAV
    // ==========================================
    const navToggle = byId("navToggle");
    const siteNav = byId("siteNav");

    if (navToggle && siteNav) {
        const cerrarMenu = () => {
            siteNav.classList.remove("active");
            siteNav.classList.remove("is-open");
        };

        navToggle.addEventListener("click", () => {
            const activo = siteNav.classList.toggle("active");
            siteNav.classList.toggle("is-open", activo);
        });

        siteNav.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", cerrarMenu);
        });

        document.addEventListener("click", (event) => {
            const clickFuera = !siteNav.contains(event.target) && !navToggle.contains(event.target);
            if (clickFuera && siteNav.classList.contains("active")) {
                cerrarMenu();
            }
        });
    }

    // ==========================================
    // ANIMACIÓN DE ENTRADA
    // ==========================================
    const revelables = document.querySelectorAll(
        ".glass-panel, .sim-card, .info-card, .section-heading, .table-wrap, .result-box"
    );

    revelables.forEach((el) => el.classList.add("reveal"));

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        revelables.forEach((el) => observer.observe(el));
    } else {
        revelables.forEach((el) => el.classList.add("visible"));
    }

    // ==========================================
    // SIMULADOR A: ABASTECIMIENTO DE CARBURANTES
    // ==========================================
    const formA = byId("form-sim-a");
    const resA = byId("res-sim-a");

    if (formA && resA) {
        formA.addEventListener("submit", (event) => {
            event.preventDefault();

            const validacion = leerGrupo([
                { key: "reservaInicial", id: "a-reserva", label: "Reserva inicial", opts: { min: 0 } },
                { key: "consumoDiario", id: "a-consumo", label: "Consumo diario", opts: { min: 0 } },
                { key: "reabastecimiento", id: "a-reabastecimiento", label: "Reabastecimiento diario", opts: { min: 0 } },
                { key: "nivelCritico", id: "a-critico", label: "Nivel crítico", opts: { min: 0 } }
            ]);

            if (!validacion.ok) {
                mostrarResultado(
                    resA,
                    "warning",
                    `<div class="res-header"><h4>Revisa tus datos</h4></div><p>${escapeHTML(validacion.error)}</p>`
                );
                return;
            }

            const { reservaInicial, consumoDiario, reabastecimiento, nivelCritico } = validacion.values;
            const perdidaNetaDiaria = consumoDiario - reabastecimiento;
            const consumoAlto = consumoDiario * 1.15;
            const perdidaAlto = consumoAlto - reabastecimiento;

            let tipoClase = "success";
            let titulo = "Reserva estable";
            let items = [];

            if (perdidaNetaDiaria <= 0) {
                const crecimientoDiario = Math.abs(perdidaNetaDiaria);
                const crecimientoMensual = crecimientoDiario * 30;
                const reservaEn30Dias = reservaInicial + crecimientoMensual;

                items = [
                    `<strong>Balance neto diario:</strong> +${formatNumber(Math.abs(perdidaNetaDiaria))} litros/día`,
                    `<strong>Proyección a 30 días:</strong> ${formatNumber(reservaEn30Dias)} litros`,
                    `<strong>Escenario de consumo alto (+15%):</strong> sigue siendo sostenible`,
                    `<strong>Observación:</strong> el reabastecimiento compensa o supera el consumo`
                ];
            } else {
                const diasParaCritico = Math.max(0, Math.floor((reservaInicial - nivelCritico) / perdidaNetaDiaria));
                const diasParaAgotar = Math.ceil(reservaInicial / perdidaNetaDiaria);
                const reservaEn7Dias = reservaInicial - (perdidaNetaDiaria * 7);
                const diasConConsumoAlto = perdidaAlto > 0 ? Math.ceil(reservaInicial / perdidaAlto) : Infinity;

                if (diasParaAgotar <= 3) {
                    tipoClase = "error";
                    titulo = "Desabastecimiento inminente";
                } else if (diasParaAgotar <= 7) {
                    tipoClase = "warning";
                    titulo = "Riesgo moderado de agotamiento";
                } else {
                    tipoClase = "success";
                    titulo = "Tendencia a la baja, pero aún manejable";
                }

                items = [
                    `<strong>Pérdida neta diaria:</strong> -${formatNumber(perdidaNetaDiaria)} litros/día`,
                    `<strong>Días para nivel crítico:</strong> ${diasParaCritico > 0 ? diasParaCritico : "ya se alcanzó el nivel crítico"}`,
                    `<strong>Agotamiento total estimado:</strong> ${diasParaAgotar} días`,
                    `<strong>Reserva proyectada en 7 días:</strong> ${formatNumber(reservaEn7Dias)} litros`,
                    `<strong>Escenario de consumo alto (+15%):</strong> ${Number.isFinite(diasConConsumoAlto) ? `${diasConConsumoAlto} días` : "sin agotamiento"}`,
                    `<strong>Uso relativo de la reserva:</strong> ${formatNumber((consumoDiario / (reservaInicial || 1)) * 100)}% del stock por día`
                ];
            }

            mostrarResultado(
                resA,
                tipoClase,
                `
                <div class="res-header"><h4>${escapeHTML(titulo)}</h4></div>
                <div class="res-data">
                    ${crearListaHTML(items)}
                    <div class="res-highlight">
                        Resultado interpretado con lógica de reserva, consumo y reabastecimiento diario.
                    </div>
                </div>
                `
            );
        });

        formA.addEventListener("reset", () => ocultarResultado(resA));
    }

    // ==========================================
    // SIMULADOR B: PRECIOS DE ALIMENTOS Y GASTO FAMILIAR
    // ==========================================
    const formB = byId("form-sim-b");
    const resB = byId("res-sim-b");

    if (formB && resB) {
        formB.addEventListener("submit", (event) => {
            event.preventDefault();

            const validacion = leerGrupo([
                { key: "precioAnterior", id: "b-precio-ant", label: "Precio anterior", opts: { min: 0.01 } },
                { key: "precioActual", id: "b-precio-act", label: "Precio actual", opts: { min: 0.01 } },
                { key: "cantidadSemanal", id: "b-cantidad", label: "Consumo por semana", opts: { min: 0.01 } },
                { key: "semanas", id: "b-semanas", label: "Semanas a proyectar", opts: { min: 1, entero: true } }
            ]);

            if (!validacion.ok) {
                mostrarResultado(
                    resB,
                    "warning",
                    `<div class="res-header"><h4>Revisa tus datos</h4></div><p>${escapeHTML(validacion.error)}</p>`
                );
                return;
            }

            const producto = cleanText(byId("b-producto")?.value) || "Producto analizado";
            const { precioAnterior, precioActual, cantidadSemanal, semanas } = validacion.values;

            const incrementoPrecio = precioActual - precioAnterior;
            const porcentajeAumento = ((incrementoPrecio) / precioAnterior) * 100;

            const gastoAnteriorSem = precioAnterior * cantidadSemanal;
            const gastoActualSem = precioActual * cantidadSemanal;

            const gastoAnteriorMes = gastoAnteriorSem * semanas;
            const gastoActualMes = gastoActualSem * semanas;

            const sobrecostoMensual = gastoActualMes - gastoAnteriorMes;
            const impactoTrimestral = sobrecostoMensual * 3;
            const impactoAnual = sobrecostoMensual * 12;

            let tipoClase = "success";
            if (porcentajeAumento >= 20) tipoClase = "error";
            else if (porcentajeAumento > 0) tipoClase = "warning";

            const resumen = [
                `<strong>Variación unitaria:</strong> ${incrementoPrecio > 0 ? "+" : ""}${formatBs(incrementoPrecio)} (${formatNumber(porcentajeAumento)}%)`,
                `<strong>Gasto semanal antes:</strong> ${formatBs(gastoAnteriorSem)}`,
                `<strong>Gasto semanal ahora:</strong> ${formatBs(gastoActualSem)}`,
                `<strong>Gasto proyectado antes (${semanas} semanas):</strong> ${formatBs(gastoAnteriorMes)}`,
                `<strong>Gasto proyectado ahora (${semanas} semanas):</strong> ${formatBs(gastoActualMes)}`,
                `<strong>Impacto trimestral estimado:</strong> ${formatBs(impactoTrimestral)}`,
                `<strong>Impacto anual estimado:</strong> ${formatBs(impactoAnual)}`
            ];

            mostrarResultado(
                resB,
                tipoClase,
                `
                <div class="res-header"><h4>Reporte financiero: ${escapeHTML(producto)}</h4></div>
                <div class="res-data">
                    ${crearListaHTML(resumen)}
                    <div class="res-highlight">
                        La familia gasta <strong>${formatBs(Math.abs(sobrecostoMensual))}</strong>
                        ${sobrecostoMensual >= 0 ? "adicionales" : "menos"}
                        al mes en este producto.
                    </div>
                </div>
                `
            );
        });

        formB.addEventListener("reset", () => ocultarResultado(resB));
    }

    // ==========================================
    // SIMULADOR C: COSTO DE TRANSPORTE
    // ==========================================
    const formC = byId("form-sim-c");
    const resC = byId("res-sim-c");

    if (formC && resC) {
        formC.addEventListener("submit", (event) => {
            event.preventDefault();

            const validacion = leerGrupo([
                { key: "distanciaNormal", id: "c-dist-norm", label: "Distancia normal", opts: { min: 0 } },
                { key: "distanciaDesvio", id: "c-dist-desv", label: "Distancia con desvío", opts: { min: 0 } },
                { key: "costoKm", id: "c-costo-km", label: "Costo por kilómetro", opts: { min: 0.01 } },
                { key: "viajes", id: "c-viajes", label: "Viajes por semana", opts: { min: 1, entero: true } }
            ]);

            if (!validacion.ok) {
                mostrarResultado(
                    resC,
                    "warning",
                    `<div class="res-header"><h4>Revisa tus datos</h4></div><p>${escapeHTML(validacion.error)}</p>`
                );
                return;
            }

            const { distanciaNormal, distanciaDesvio, costoKm, viajes } = validacion.values;

            const costoRutaNormal = distanciaNormal * costoKm;
            const costoRutaDesvio = distanciaDesvio * costoKm;
            const diferenciaPorViaje = costoRutaDesvio - costoRutaNormal;
            const extraSemanal = diferenciaPorViaje * viajes;
            const extraMensual = extraSemanal * 4.33;
            const porcentajeAumento = distanciaNormal > 0 ? ((distanciaDesvio - distanciaNormal) / distanciaNormal) * 100 : 0;
            const ratioRuta = distanciaNormal > 0 ? (distanciaDesvio / distanciaNormal) : 0;

            let tipoClase = "success";
            if (extraSemanal > 100 || porcentajeAumento > 25) tipoClase = "error";
            else if (extraSemanal > 0) tipoClase = "warning";

            const items = [
                `<strong>Costo ruta normal (por viaje):</strong> ${formatBs(costoRutaNormal)}`,
                `<strong>Costo ruta con desvío (por viaje):</strong> ${formatBs(costoRutaDesvio)}`,
                `<strong>Incremento por viaje:</strong> ${formatBs(diferenciaPorViaje)}`,
                `<strong>Incremento porcentual de distancia:</strong> ${formatNumber(porcentajeAumento)}%`,
                `<strong>Multiplicador de ruta:</strong> x${formatNumber(ratioRuta, 2)}`,
                `<strong>Gasto adicional semanal:</strong> ${formatBs(extraSemanal)}`,
                `<strong>Gasto adicional mensual:</strong> ${formatBs(extraMensual)}`
            ];

            mostrarResultado(
                resC,
                tipoClase,
                `
                <div class="res-header"><h4>Evaluación logística de transporte</h4></div>
                <div class="res-data">
                    ${crearListaHTML(items)}
                    <div class="res-highlight">
                        El desvío eleva el costo operativo y presiona el presupuesto semanal del traslado.
                    </div>
                </div>
                `
            );
        });

        formC.addEventListener("reset", () => ocultarResultado(resC));
    }

    // ==========================================
    // SIMULADOR D: PRESUPUESTO FAMILIAR
    // ==========================================
    const tbodyCompras = byId("d-tbody");
    const btnAddRow = byId("btn-add-row");
    const btnCalcPresupuesto = byId("btn-calc-presupuesto");
    const resD = byId("res-sim-d");
    const inputPresupuesto = byId("d-presupuesto");

    function crearFilaProducto(datos = {}) {
        const tr = document.createElement("tr");
        tr.className = "purchase-row";
        tr.innerHTML = `
            <td><input type="text" class="d-item" placeholder="Ej: Leche" value="${escapeHTML(datos.item || "")}" required></td>
            <td><input type="number" class="d-precio" min="0" step="0.5" value="${Number.isFinite(datos.precio) ? datos.precio : 0}" required></td>
            <td><input type="number" class="d-cant" min="1" step="1" value="${Number.isFinite(datos.cantidad) ? datos.cantidad : 1}" required></td>
            <td class="d-subtotal">${formatBs((Number(datos.precio) || 0) * (Number(datos.cantidad) || 0))}</td>
            <td><button type="button" class="btn-icon btn-remove" aria-label="Eliminar producto">✖</button></td>
        `;
        return tr;
    }

    function recalcularSubtotalFila(fila) {
        if (!fila) return 0;
        const precio = Number(cleanText(fila.querySelector(".d-precio")?.value).replace(",", "."));
        const cantidad = Number(cleanText(fila.querySelector(".d-cant")?.value).replace(",", "."));
        const subtotal = (Number.isFinite(precio) ? precio : 0) * (Number.isFinite(cantidad) ? cantidad : 0);
        const celda = fila.querySelector(".d-subtotal");
        if (celda) celda.textContent = formatBs(subtotal);
        return subtotal;
    }

    function asegurarFilaInicial() {
        if (tbodyCompras && tbodyCompras.children.length === 0) {
            tbodyCompras.appendChild(crearFilaProducto());
        }
    }

    function calcularTotalCompra() {
        const filas = Array.from(tbodyCompras.querySelectorAll("tr"));
        let total = 0;
        const detalle = [];

        filas.forEach((fila, index) => {
            const nombre = cleanText(fila.querySelector(".d-item")?.value);
            const precio = Number(cleanText(fila.querySelector(".d-precio")?.value).replace(",", "."));
            const cantidad = Number(cleanText(fila.querySelector(".d-cant")?.value).replace(",", "."));

            const p = Number.isFinite(precio) ? precio : 0;
            const c = Number.isFinite(cantidad) ? cantidad : 0;
            const subtotal = p * c;

            if (nombre || subtotal > 0) {
                total += subtotal;
                detalle.push({
                    index: index + 1,
                    nombre: nombre || `Producto ${index + 1}`,
                    subtotal
                });
            }
        });

        return { total, detalle };
    }

    if (tbodyCompras && btnAddRow && btnCalcPresupuesto && inputPresupuesto && resD) {
        asegurarFilaInicial();

        btnAddRow.addEventListener("click", () => {
            tbodyCompras.appendChild(crearFilaProducto());
        });

        tbodyCompras.addEventListener("input", (event) => {
            const fila = event.target.closest("tr");
            if (!fila) return;
            if (event.target.matches(".d-precio, .d-cant")) {
                recalcularSubtotalFila(fila);
            }
        });

        tbodyCompras.addEventListener("click", (event) => {
            const btn = event.target.closest(".btn-remove");
            if (!btn) return;

            const fila = btn.closest("tr");
            if (!fila) return;

            fila.remove();
            asegurarFilaInicial();
        });

        btnCalcPresupuesto.addEventListener("click", () => {
            const presupuesto = Number(cleanText(inputPresupuesto.value).replace(",", "."));

            if (!Number.isFinite(presupuesto) || presupuesto <= 0) {
                mostrarResultado(
                    resD,
                    "warning",
                    `<div class="res-header"><h4>Presupuesto inválido</h4></div><p>Ingresa un presupuesto mayor que cero para continuar.</p>`
                );
                return;
            }

            const { total, detalle } = calcularTotalCompra();
            const saldo = presupuesto - total;
            const porcentajeUso = (total / presupuesto) * 100;
            const promedioItem = detalle.length > 0 ? total / detalle.length : 0;
            const tensionFinanciera = total / (presupuesto || 1);

            let tipoClase = "success";
            let clasificacion = "Bajo / sostenible";
            if (saldo < 0) {
                tipoClase = "error";
                clasificacion = "Alto / déficit";
            } else if (porcentajeUso >= 90) {
                tipoClase = "warning";
                clasificacion = "Medio-alto / al límite";
            }

            const items = [
                `<strong>Total de la compra:</strong> ${formatBs(total)}`,
                `<strong>Saldo restante:</strong> ${formatBs(saldo)}`,
                `<strong>Presupuesto utilizado:</strong> ${formatNumber(porcentajeUso)}%`,
                `<strong>Promedio por producto:</strong> ${formatBs(promedioItem)}`,
                `<strong>Índice de tensión financiera:</strong> ${formatNumber(tensionFinanciera, 2)}`
            ];

            const detalleHTML = detalle.length
                ? `<div class="res-highlight">
                       <strong>Detalle de productos:</strong>
                       ${crearListaHTML(
                            detalle.map((item) => {
                                return `<strong>${escapeHTML(item.nombre)}</strong> — ${formatBs(item.subtotal)}`;
                            })
                        )}
                   </div>`
                : "";

            mostrarResultado(
                resD,
                tipoClase,
                `
                <div class="res-header"><h4>Evaluación del presupuesto familiar</h4></div>
                <div class="res-data">
                    ${crearListaHTML(items)}
                    ${detalleHTML}
                    <div class="res-highlight">
                        Clasificación del gasto: <strong>${clasificacion}</strong>.
                        ${saldo < 0 ? "El presupuesto no alcanza; falta dinero para cubrir la compra." : "La compra es viable con el presupuesto ingresado."}
                    </div>
                </div>
                `
            );
        });
    }

    // ==========================================
    // SIMULADOR E: RUMORES Y COMPRAS DE PÁNICO
    // ==========================================
    const formE = byId("form-sim-e");
    const resE = byId("res-sim-e");

    if (formE && resE) {
        formE.addEventListener("submit", (event) => {
            event.preventDefault();

            const validacion = leerGrupo([
                { key: "stock", id: "e-stock", label: "Stock disponible", opts: { min: 0 } },
                { key: "demandaNormal", id: "e-demanda", label: "Demanda normal", opts: { min: 0 } },
                { key: "rumor", id: "e-rumor", label: "Aumento por rumor", opts: { min: 0 } }
            ]);

            if (!validacion.ok) {
                mostrarResultado(
                    resE,
                    "warning",
                    `<div class="res-header"><h4>Revisa tus datos</h4></div><p>${escapeHTML(validacion.error)}</p>`
                );
                return;
            }

            const { stock, demandaNormal, rumor } = validacion.values;
            const nuevaDemanda = demandaNormal + (demandaNormal * rumor / 100);
            const diferencia = nuevaDemanda - demandaNormal;
            const stockRestante = stock - nuevaDemanda;
            const cobertura = nuevaDemanda > 0 ? (stock / nuevaDemanda) * 100 : 0;
            const familiasCubiertas = demandaNormal > 0 ? Math.floor(stock / demandaNormal) : 0;

            let tipoClase = "success";
            let titulo = "El stock resiste";
            if (stockRestante < 0) {
                tipoClase = "error";
                titulo = "Rotura de stock inminente";
            } else if (stockRestante < stock * 0.1) {
                tipoClase = "warning";
                titulo = "Cobertura muy ajustada";
            }

            const items = [
                `<strong>Nueva demanda:</strong> ${formatNumber(nuevaDemanda, 0)} unidades`,
                `<strong>Diferencia respecto a la demanda normal:</strong> +${formatNumber(diferencia, 0)} unidades`,
                `<strong>Stock restante:</strong> ${formatNumber(Math.max(0, stockRestante), 0)} unidades`,
                `<strong>Cobertura del stock:</strong> ${formatNumber(cobertura)}%`,
                `<strong>Unidades atendibles con demanda normal:</strong> ${familiasCubiertas} bloques`
            ];

            mostrarResultado(
                resE,
                tipoClase,
                `
                <div class="res-header"><h4>${escapeHTML(titulo)}</h4></div>
                <div class="res-data">
                    ${crearListaHTML(items)}
                    <div class="res-highlight">
                        ${stockRestante < 0
                            ? `La demanda supera el stock por <strong>${formatNumber(Math.abs(stockRestante), 0)}</strong> unidades.`
                            : `El stock actual cubre el aumento especulativo por rumor.`
                        }
                    </div>
                </div>
                `
            );
        });

        formE.addEventListener("reset", () => ocultarResultado(resE));
    }

    // ==========================================
    // SIMULADOR F: PÉRDIDA DEL PODER ADQUISITIVO
    // ==========================================
    const formF = byId("form-sim-f");
    const resF = byId("res-sim-f");

    if (formF && resF) {
        formF.addEventListener("submit", (event) => {
            event.preventDefault();

            const validacion = leerGrupo([
                { key: "ingreso", id: "f-ingreso", label: "Ingreso mensual familiar", opts: { min: 0.01 } },
                { key: "gastoAnterior", id: "f-gasto-ant", label: "Gasto mensual anterior", opts: { min: 0 } },
                { key: "gastoActual", id: "f-gasto-act", label: "Gasto mensual actual", opts: { min: 0 } }
            ]);

            if (!validacion.ok) {
                mostrarResultado(
                    resF,
                    "warning",
                    `<div class="res-header"><h4>Revisa tus datos</h4></div><p>${escapeHTML(validacion.error)}</p>`
                );
                return;
            }

            const { ingreso, gastoAnterior, gastoActual } = validacion.values;
            const aumentoGasto = gastoActual - gastoAnterior;
            const perdidaPoder = (aumentoGasto / ingreso) * 100;
            const saldoAnterior = ingreso - gastoAnterior;
            const saldoActual = ingreso - gastoActual;
            const capacidadAnterior = gastoAnterior > 0 ? ingreso / gastoAnterior : 0;
            const capacidadActual = gastoActual > 0 ? ingreso / gastoActual : 0;
            const deterioroCapacidad = capacidadAnterior - capacidadActual;

            let tipoClase = "success";
            let afectacion = "Moderada";
            if (saldoActual < 0) {
                tipoClase = "error";
                afectacion = "Crítica";
            } else if (perdidaPoder > 10) {
                tipoClase = "warning";
                afectacion = "Grave";
            }

            const items = [
                `<strong>Aumento del gasto:</strong> ${formatBs(aumentoGasto)}`,
                `<strong>Pérdida del poder adquisitivo:</strong> ${formatNumber(perdidaPoder)}%`,
                `<strong>Saldo antes:</strong> ${formatBs(saldoAnterior)}`,
                `<strong>Saldo actual:</strong> ${formatBs(saldoActual)}`,
                `<strong>Capacidad de compra antes:</strong> ${formatNumber(capacidadAnterior, 2)} veces`,
                `<strong>Capacidad de compra actual:</strong> ${formatNumber(capacidadActual, 2)} veces`,
                `<strong>Deterioro de la capacidad de compra:</strong> ${formatNumber(deterioroCapacidad, 2)} puntos`
            ];

            mostrarResultado(
                resF,
                tipoClase,
                `
                <div class="res-header"><h4>Evaluación macroeconómica familiar</h4></div>
                <div class="res-data">
                    ${crearListaHTML(items)}
                    <div class="res-highlight">
                        Nivel de afectación socioeconómica: <strong>${escapeHTML(afectacion)}</strong>.
                        ${saldoActual < 0
                            ? "El ingreso no alcanza para cubrir la canasta actual."
                            : "Todavía existe margen, pero el poder de compra se está reduciendo."
                        }
                    </div>
                </div>
                `
            );
        });

        formF.addEventListener("reset", () => ocultarResultado(resF));
    }

    // ==========================================
    // PRECALENTAR LA TABLA DINÁMICA DE COMPRA
    // ==========================================
    if (tbodyCompras && tbodyCompras.children.length === 0) {
        tbodyCompras.appendChild(crearFilaProducto());
    }
});