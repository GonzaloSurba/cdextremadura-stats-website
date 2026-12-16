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
import VerPartido from "./VerPartido";

const estadoPartidoTexto = {
    aplazado: "Aplz.",
    suspendido: "Susp."
}

export default function PartidoPreview({ partido }) {
    return (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 md:gap-4 bg-surface border border-outline-variant rounded-2xl p-md hover:border-primary/50 transition-colors">
            <div className="flex min-w-0 flex-col-reverse md:flex-row items-center justify-center gap-1 text-center md:justify-end md:gap-2.5 md:text-right">
                <span className="font-bold text-xs md:truncate md:text-sm">
                    {partido.equipo_local_rel.nombre_corto || partido.equipo_local_rel.nombre}
                </span>
                <EscudoEquipo equipo_nombre={partido.equipo_local_rel.nombre} ruta_escudo={partido.equipo_local_rel.ruta_escudo} />
            </div>
            <div className="flex flex-col items-center gap-xs px-md">
                <div className="whitespace-nowrap bg-secondary text-white font-display-xl px-md py-xs rounded-lg text-xl tracking-tighter">
                    {partido.estado === "jugado" ? (
                        <>
                            {partido.goles_local}
                            {partido.penaltis_local != null && ` (${partido.penaltis_local})`}
                            {' - '}
                            {partido.penaltis_visitantes != null && `(${partido.penaltis_visitantes}) `}
                            {partido.goles_visitante}
                        </>
                    ) : (
                        <span title={partido.estado} aria-label={partido.estado}>{estadoPartidoTexto[partido.estado]}</span>
                    )}
                </div>
                {(partido.equipo_local === 1 || partido.equipo_visitante === 1) && <VerPartido partido_id={partido.id} />}
            </div>
            <div className="flex min-w-0 flex-col md:flex-row items-center justify-center gap-1 text-center md:justify-start md:gap-2.5 md:text-left">
                <EscudoEquipo equipo_nombre={partido.equipo_visitante_rel.nombre} ruta_escudo={partido.equipo_visitante_rel.ruta_escudo} />
                <span className="font-bold text-xs md:truncate md:text-sm">
                    {partido.equipo_visitante_rel.nombre_corto || partido.equipo_visitante_rel.nombre}
                </span>
            </div>
        </div>
    )
}