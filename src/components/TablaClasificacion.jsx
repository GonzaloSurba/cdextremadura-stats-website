/*
 * ExtremaduraStats
 * Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */
import EscudoEquipo from "./EscudoEquipo";

/**
 * Calcula las posiciones de la clasificación afectadas
 * por puestos de ascenso o descenso.
 */
function calcularPosicionesAscYDesc(competicionObj) {
    if (!competicionObj) return null;

    const {
        num_equipos: totalEquipos,
        puestos_ascenso_directo: ascDirecto = 0,
        puestos_po_ascenso_campeones: poCampeones = 0,
        puestos_po_ascenso: poAscenso = 0,
        puestos_po_descenso: poDescenso = 0,
        puestos_descenso_directo: descDirecto = 0,
    } = competicionObj;

    if (!totalEquipos || totalEquipos === 0) return null;

    const afectados = ascDirecto + poCampeones + poAscenso + poDescenso + descDirecto;
    if (totalEquipos < afectados) {
        throw new Error(`Hay más equipos afectados que equipos en la clasificación.`)
    }

    const rango = (desde, cantidad) =>
        Array.from({ length: cantidad }, (_, i) => desde + i);

    const inicioDescDirecto = totalEquipos - descDirecto + 1;
    const inicioPoDescenso = inicioDescDirecto - poDescenso;

    return {
        ascenso_directo: rango(1, ascDirecto),
        po_ascenso_campeones: rango(1 + ascDirecto, poCampeones),
        po_ascenso: rango(1 + ascDirecto + poCampeones, poAscenso),
        po_descenso: rango(inicioPoDescenso, poDescenso),
        descenso_directo: rango(inicioDescDirecto, descDirecto),
    };
}

function estilosPuesto(afectacion) {
    switch (afectacion) {
        case "ascenso_directo":
            return ["Ascenso", "bg-green-300"]
        case "po_ascenso_campeones":
            return ["Playoff campeones", "bg-green-200"]
        case "po_ascenso":
            return ["Playoff ascenso", "bg-green-100"]
        case "po_descenso":
            return ["Playoff permanencia", "bg-red-200"]
        case "descenso_directo":
            return ["Descenso", "bg-red-300"]
        default:
            return ["Permanencia", ""]
    }
}

function CampoLeyenda({ afectacion }) {
    const [nombre, estiloPos] = estilosPuesto(afectacion);
    return (
        <div className="flex items-center md:justify-center gap-2">
            <div className={`w-4 h-4 ${estiloPos}`} aria-hidden="true"></div>
            <span>{nombre}</span>
        </div>
    )
}

function CampoFila({ children, className = null, ariaLabel = null }) {
    return (
        <td className={`p-lg ${className ?? ''}`} aria-label={ariaLabel}>{children}</td>
    )
}

function FilaEquipoClasificacion({ index, posicionesAfectadas, equipo_nombre, ruta_escudo, nombre_corto,
        equipo_principal, pj, pg, pe, pp, gf, gc, dg, pts }) {
    const puesto = index + 1;
    const puestoAfectado = pos =>
        Object.keys(posicionesAfectadas).find(zona => posicionesAfectadas[zona].includes(pos)) ?? null;
    const [nombre, estiloPos] = estilosPuesto(puestoAfectado(puesto));

    return (
        <tr className={`border-t border-outline-variant ${equipo_principal ? 'bg-yellow-300/5' : 'bg-primary/5'}`}>
            <CampoFila className={`font-bold text-center ${estiloPos ?? ''}`} ariaLabel={`Posición ${puesto}: ${nombre}`}>
                {puesto}
            </CampoFila>
            <CampoFila className={"font-bold"}>
                <div className="flex items-center gap-2">
                    <EscudoEquipo equipo_nombre={equipo_nombre} ruta_escudo={ruta_escudo} />
                    <span className="truncate">{nombre_corto}</span>
                </div>
            </CampoFila>
            <CampoFila>{pj}</CampoFila>
            <CampoFila>{pg}</CampoFila>
            <CampoFila>{pe}</CampoFila>
            <CampoFila>{pp}</CampoFila>
            <CampoFila>{gf}</CampoFila>
            <CampoFila>{gc}</CampoFila>
            <CampoFila>{dg}</CampoFila>
            <CampoFila className={"font-display-xl text-primary text-xl"}>{pts}</CampoFila>
        </tr>
    )
}

export default function TablaClasificacion({ clasificacion, competicionObj = null }) {
    const posicionesAfectadas = calcularPosicionesAscYDesc(competicionObj);
    // Me quedo con las posibilidades de puestos usadas en esta clasificación para la leyenda
    const filtradoPosiciones = Object.entries(posicionesAfectadas)
        .filter(([_, valor]) => !(Array.isArray(valor) && valor.length === 0))
        .map(([clave]) => clave);

    return (
        <div className="bg-surface border border-outline-variant rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-surface-variant/30 text-xs font-bold uppercase tracking-widest text-gray-500">
                            <th className="p-lg text-center" title="Posición" scope="col">
                                <span aria-hidden="true">Pos</span>
                                <span className="sr-only">Posición</span>
                            </th>
                            <th className="p-lg" scope="col">Equipo</th>
                            <th className="p-lg" title="Partidos jugados" scope="col">
                                <span aria-hidden="true">PJ</span>
                                <span className="sr-only">Partidos jugados</span>
                            </th>
                            <th className="p-lg" title="Partidos ganados" scope="col">
                                <span aria-hidden="true">PG</span>
                                <span className="sr-only">Partidos ganados</span>
                            </th>
                            <th className="p-lg" title="Partidos empatados" scope="col">
                                <span aria-hidden="true">PE</span>
                                <span className="sr-only">Partidos empatados</span>
                            </th>
                            <th className="p-lg" title="Partidos perdidos" scope="col">
                                <span aria-hidden="true">PP</span>
                                <span className="sr-only">Partidos perdidos</span>
                            </th>
                            <th className="p-lg" title="Goles a favor" scope="col">
                                <span aria-hidden="true">GF</span>
                                <span className="sr-only">Goles a favor</span>
                            </th>
                            <th className="p-lg" title="Goles en contra" scope="col">
                                <span aria-hidden="true">GC</span>
                                <span className="sr-only">Goles en contra</span>
                            </th>
                            <th className="p-lg" title="Diferencia de goles" scope="col">
                                <span aria-hidden="true">DF</span>
                                <span className="sr-only">Diferencia de goles</span>
                            </th>
                            <th className="p-lg text-primary" title="Puntos" scope="col">
                                <span aria-hidden="true">PTS</span>
                                <span className="sr-only">Puntos</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="font-body-md">
                        {clasificacion.map((equipo, index) => (
                            <FilaEquipoClasificacion key={equipo.equipo_id} index={index} posicionesAfectadas={posicionesAfectadas} {...equipo} />
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="flex flex-col md:items-center gap-2 bg-surface-variant/30 text-xs font-bold uppercase tracking-widest text-gray-500 p-lg">
                <span>Leyenda:</span>
                <div className="flex flex-col md:flex-row gap-3">
                    {filtradoPosiciones.map((p, i) => (
                        <CampoLeyenda key={i} afectacion={p} />
                    ))}
                </div>
            </div>
        </div>
    );
}