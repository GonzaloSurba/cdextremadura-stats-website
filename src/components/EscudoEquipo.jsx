/*
 * ExtremaduraStats
 * Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */
import sinEscudo from '../assets/sin_escudo.webp';

export default function EscudoEquipo({ equipo_nombre, ruta_escudo, size = 8 }) {
    return (
        <img
            src={ruta_escudo?.trim() || sinEscudo}
            alt={`Escudo de ${equipo_nombre}`}
            style={{
                width: `calc(var(--spacing) * ${size})`,
                height: `calc(var(--spacing) * ${size})`,
            }}
            className="shrink-0 object-contain"
            loading="lazy"
            onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = sinEscudo;
            }}
        />
    )
}