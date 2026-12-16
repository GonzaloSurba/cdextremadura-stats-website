/*
 * ExtremaduraStats
 * Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */
import { Fragment, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { equiposApi, partidosApi } from '../services/api';
import Loader from '../components/Loader/Loader';
import EscudoEquipo from '../components/EscudoEquipo';
import { BsSearch, BsSortDown } from "react-icons/bs";
import PartidoPreview from '../components/PartidoPreview';
import { Helmet } from 'react-helmet-async';

export default function Partidos() {
    const [searchParams, setSearchParams] = useSearchParams();
    const equipoRivalParam = searchParams.get('equipo');
    const equipoRival = equipoRivalParam && /^\d+$/.test(equipoRivalParam)
        ? Number(equipoRivalParam)
        : null;

    const [coincidencias, setCoincidencias] = useState([]);
    const [buscando, setBuscando] = useState(false);
    const [errorBusqueda, setErrorBusqueda] = useState(null);
    const [ultimaConsulta, setUltimaConsulta] = useState('');
    const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
    const [indiceActivo, setIndiceActivo] = useState(-1);

    const [partidos, setPartidos] = useState([]);
    const [cargandoPartidos, setCargandoPartidos] = useState(Boolean(equipoRival));
    const [errorPartidos, setErrorPartidos] = useState(null);
    const [reintentosPartidos, setReintentosPartidos] = useState(0);
    const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);

    const [busqueda, setBusqueda] = useState('');
    const [criterioOrden, setCriterioOrden] = useState('antiguos');
    const ultimoNombreEquipo = useRef('');

    useEffect(() => {
        let cancelado = false;
        const termino = busqueda.trim();

        const timeoutId = setTimeout(async () => {
            if (cancelado) return;

            if (termino.length < 2) {
                setCoincidencias([]);
                setBuscando(false);
                setErrorBusqueda(null);
                setUltimaConsulta('');
                setIndiceActivo(-1);
                return;
            }

            setBuscando(true);
            setErrorBusqueda(null);

            try {
                const data = await equiposApi.getPorNombre(termino);
                if (cancelado) return;
                setCoincidencias((data ?? []).filter((equipo) => !equipo.equipo_principal));
                setUltimaConsulta(termino);
                setIndiceActivo(-1);
            } catch (err) {
                if (cancelado) return;
                console.error("Error buscando los equipos:", err);
                setErrorBusqueda("No se pudieron cargar los equipos");
                setCoincidencias([]);
                setUltimaConsulta(termino);
                setIndiceActivo(-1);
            } finally {
                if (!cancelado) setBuscando(false);
            }
        }, 300);

        return () => {
            cancelado = true;
            clearTimeout(timeoutId);
        };
    }, [busqueda]);

    useEffect(() => {
        if (!equipoRival) return;

        let cancelado = false;

        equiposApi.get(equipoRival)
            .then((equipo) => {
                if (cancelado) return;
                setEquipoSeleccionado(equipo);
                setBusqueda((actual) => {
                    const actualLimpio = actual.trim();
                    if (!actualLimpio || actualLimpio === ultimoNombreEquipo.current) {
                        return equipo.nombre;
                    }
                    return actual;
                });
                ultimoNombreEquipo.current = equipo.nombre;
            })
            .catch((err) => {
                if (cancelado) return;
                console.error("Error cargando el equipo seleccionado:", err);
            });

        return () => { cancelado = true; };
    }, [equipoRival]);

    useEffect(() => {
        let cancelado = false;

        const cargar = async () => {
            setErrorPartidos(null);

            if (!equipoRival) {
                setPartidos([]);
                setCargandoPartidos(false);
                return;
            }

            setCargandoPartidos(true);
            try {
                const data = await partidosApi.getPartidosRival(equipoRival);
                if (!cancelado) setPartidos(data ?? []);
            } catch (err) {
                if (cancelado) return;
                console.error("Error cargando los partidos:", err);
                setErrorPartidos("No se pudieron cargar los partidos");
            } finally {
                if (!cancelado) setCargandoPartidos(false);
            }
        };
        cargar();
        return () => { cancelado = true; };
    }, [equipoRival, reintentosPartidos]);

    const seleccionarEquipoRival = (equipo) => {
        setEquipoSeleccionado(equipo);
        setBusqueda(equipo.nombre);
        setCoincidencias([]);
        setMostrarSugerencias(false);
        setIndiceActivo(-1);
        setSearchParams((prev) => {
            const params = new URLSearchParams(prev);
            params.set('equipo', String(equipo.id));
            return params;
        }, { replace: true });
    };

    const manejarTeclado = (e) => {
        if (!mostrarSugerencias || coincidencias.length === 0) {
            if (e.key === 'ArrowDown' && coincidencias.length > 0) {
                e.preventDefault();
                setMostrarSugerencias(true);
                setIndiceActivo(0);
            }
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setIndiceActivo((prev) => (prev + 1) % coincidencias.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setIndiceActivo((prev) => (prev <= 0 ? coincidencias.length - 1 : prev - 1));
        } else if (e.key === 'Enter') {
            if (indiceActivo >= 0 && indiceActivo < coincidencias.length) {
                e.preventDefault();
                seleccionarEquipoRival(coincidencias[indiceActivo]);
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setMostrarSugerencias(false);
            setIndiceActivo(-1);
        }
    };

    const manejarBlur = (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
            setMostrarSugerencias(false);
            setIndiceActivo(-1);
        }
    };

    const partidosAgrupados = useMemo(() => {
        const signo = criterioOrden === 'antiguos' ? 1 : -1;
        const ordenados = [...partidos].sort(
            (a, b) => signo * (new Date(a.fecha) - new Date(b.fecha))
        );
        return Map.groupBy(
            ordenados,
            (p) => p.competicion_temporada_rel?.temporada_rel?.nombre ?? 'Sin temporada'
        );
    }, [partidos, criterioOrden]);

    const terminoBusqueda = busqueda.trim();
    const hayBusquedaSuficiente = mostrarSugerencias && terminoBusqueda.length >= 2;
    const consultaPendiente = hayBusquedaSuficiente && ultimaConsulta !== terminoBusqueda;
    const listaVisible = hayBusquedaSuficiente && coincidencias.length > 0;
    const buscandoVisible = hayBusquedaSuficiente && (buscando || consultaPendiente) && coincidencias.length === 0;
    const errorVisible = hayBusquedaSuficiente && !consultaPendiente && Boolean(errorBusqueda);
    const sinResultadosVisible = hayBusquedaSuficiente && !buscando && !consultaPendiente && !errorBusqueda && coincidencias.length === 0;
    const panelVisible = listaVisible || buscandoVisible || errorVisible || sinResultadosVisible;
    const equipoActual = equipoSeleccionado && equipoSeleccionado.id === equipoRival ? equipoSeleccionado : null;

    return (
        <>
            <Helmet>
                <title>Rivales del C. D. Extremadura | Extremadura Stats</title>
                <link rel="canonical" href="https://extremadurastats.es/rivales" />
                <meta name="description" content="Visualiza los partidos jugados por el equipo que quieras frente al C. D. Extremadura." />
                <meta property="og:type" content="website" />
                <meta property="og:locale" content="es_ES" />
                <meta property="og:title" content="Rivales del C. D. Extremadura | Extremadura Stats" />
                <meta property="og:description" content="Visualiza los partidos jugados por el equipo que quieras frente al C. D. Extremadura." />
                <meta property="og:url" content="https://extremadurastats.es/rivales" />
                <meta property="og:image" content="https://extremadurastats.es/og-image.png" />
                <meta property="og:site_name" content="Extremadura Stats" />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content="Rivales del C. D. Extremadura | Extremadura Stats" />
                <meta name="twitter:description" content="Visualiza los partidos jugados por el equipo que quieras frente al C. D. Extremadura." />
                <meta name="twitter:image" content="https://extremadurastats.es/og-image.png" />
                <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
                <script type="application/ld+json">
                    {JSON.stringify({
                        "@context": "https://schema.org",
                        "@graph": [
                            {
                                "@type": "WebPage",
                                "@id": "https://extremadurastats.es/rivales/#webpage",
                                "url": "https://extremadurastats.es/rivales",
                                "name": "Rivales del C. D. Extremadura - Extremadura Stats",
                                "description": "Visualiza los partidos jugados por el equipo que quieras frente al C. D. Extremadura.",
                                "publisher": {
                                    "@type": "Organization",
                                    "@id": "https://extremadurastats.es/#organization",
                                    "name": "Extremadura Stats",
                                    "url": "https://extremadurastats.es"
                                },
                                "inLanguage": "es-ES"
                            },
                            {
                                "@type": "BreadcrumbList",
                                "itemListElement": [
                                    { "@type": "ListItem", "position": 1, "name": "Inicio", "item": "https://extremadurastats.es" },
                                    { "@type": "ListItem", "position": 2, "name": "Rivales", "item": "https://extremadurastats.es/rivales" }
                                ]
                            }
                        ]
                    })}
                </script>
            </Helmet>

            <div className="max-w-6xl mx-auto px-lg py-xl space-y-xl">

                <div className="border-b border-outline-variant pb-lg">
                    <h1 className="font-display-xl text-4xl uppercase tracking-tighter text-secondary">
                        Rivales
                    </h1>
                    <p className="text-on-surface-variant">Busca todos los partidos jugados contra un equipo concreto</p>
                </div>

                <div className="bg-surface border border-outline-variant rounded-3xl p-lg grid grid-cols-1 md:grid-cols-2 gap-md items-end shadow-sm">

                    <div className="relative space-y-xs" onBlur={manejarBlur}>
                        <label
                            htmlFor="filtro-nombre"
                            className="text-[11px] font-bold uppercase text-gray-600 tracking-wider flex items-center gap-xs"
                        >
                            <BsSearch aria-hidden="true" /> Buscar por nombre
                        </label>
                        <input
                            id="filtro-nombre"
                            type="text"
                            placeholder="Nombre del equipo"
                            value={busqueda}
                            onChange={(e) => {
                                setBusqueda(e.target.value);
                                setMostrarSugerencias(true);
                                setIndiceActivo(-1);
                            }}
                            onFocus={() => {
                                if (coincidencias.length > 0) setMostrarSugerencias(true);
                            }}
                            onKeyDown={manejarTeclado}
                            role="combobox"
                            aria-autocomplete="list"
                            aria-expanded={panelVisible}
                            aria-controls={listaVisible ? "lista-equipos" : undefined}
                            aria-activedescendant={listaVisible && indiceActivo >= 0 && indiceActivo < coincidencias.length ? `equipo-opcion-${coincidencias[indiceActivo].id}` : undefined}
                            aria-haspopup="listbox"
                            autoComplete="off"
                            className="w-full bg-surface-variant/20 border border-outline-variant/60 rounded-xl px-md py-sm text-sm focus:outline-none focus:border-primary transition-colors"
                        />

                        {panelVisible && (
                            <div className="absolute left-0 right-0 top-full z-20 mt-xs overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-lg">
                                {buscandoVisible && (
                                    <p className="px-md py-sm text-xs text-gray-500" role="status">Buscando equipos…</p>
                                )}

                                {errorVisible && (
                                    <p className="px-md py-sm text-xs text-red-500" role="alert">{errorBusqueda}</p>
                                )}

                                {sinResultadosVisible && (
                                    <p className="px-md py-sm text-xs text-gray-500 italic" role="status">No se encontraron equipos.</p>
                                )}

                                {listaVisible && (
                                    <ul id="lista-equipos" role="listbox" aria-label="Equipos encontrados">
                                        {coincidencias.map((equipo, index) => (
                                            <li
                                                key={equipo.id}
                                                id={`equipo-opcion-${equipo.id}`}
                                                role="option"
                                                aria-selected={index === indiceActivo}
                                                onMouseDown={(e) => e.preventDefault()}
                                                onClick={() => seleccionarEquipoRival(equipo)}
                                                onMouseEnter={() => setIndiceActivo(index)}
                                                className={`flex w-full cursor-pointer items-center gap-sm px-md py-sm text-left text-sm transition-colors ${index === indiceActivo ? 'bg-surface-variant/40' : ''}`}
                                            >
                                                <EscudoEquipo equipo_nombre={equipo.nombre} ruta_escudo={equipo.ruta_escudo} size={6} />
                                                <span className="flex min-w-0 flex-col">
                                                    <span className="truncate font-bold text-secondary">{equipo.nombre}</span>
                                                    {equipo.localidad && (
                                                        <span className="truncate text-xs text-gray-500">{equipo.localidad}</span>
                                                    )}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="space-y-xs">
                        <label
                            htmlFor="filtro-ordenacion"
                            className="text-[11px] font-bold uppercase text-gray-600 tracking-wider flex items-center gap-xs"
                        >
                            <BsSortDown aria-hidden="true" /> Ordenar por
                        </label>
                        <select
                            id="filtro-ordenacion"
                            value={criterioOrden}
                            onChange={(e) => setCriterioOrden(e.target.value)}
                            className="w-full bg-surface-variant/20 border border-outline-variant/60 rounded-xl px-md py-sm text-sm font-bold text-secondary focus:outline-none focus:border-primary transition-colors h-9.5"
                        >
                            <option value="recientes">Más recientes primero</option>
                            <option value="antiguos">Más antiguos primero</option>
                        </select>
                    </div>

                </div>

                {equipoActual && (
                    <div className="flex items-center gap-md bg-surface border border-outline-variant rounded-3xl p-lg shadow-sm">
                        <EscudoEquipo equipo_nombre={equipoActual.nombre} ruta_escudo={equipoActual.ruta_escudo} size={12} />
                        <div className="min-w-0">
                            <h2 className="font-display-xl text-2xl uppercase tracking-tighter text-secondary md:truncate">
                                Partidos contra {equipoActual.nombre}
                            </h2>
                            {equipoActual.localidad && (
                                <p className="text-xs text-gray-500">{equipoActual.localidad}</p>
                            )}
                        </div>
                    </div>
                )}

                {!equipoRival ? (
                    <div className="text-center py-xl bg-surface border border-dashed border-outline-variant rounded-3xl text-gray-500 italic" role="status">
                        Busca y selecciona un equipo para ver sus partidos contra el C. D. Extremadura.
                    </div>
                ) : cargandoPartidos ? (
                    <Loader />
                ) : errorPartidos ? (
                    <div className="text-center py-xl space-y-md" role="alert">
                        <p className="text-red-500">{errorPartidos}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setCargandoPartidos(true);
                                setReintentosPartidos((n) => n + 1);
                            }}
                            className="px-lg py-sm bg-primary text-white rounded-full font-bold uppercase tracking-wider text-sm hover:bg-primary-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : (
                    <>
                        <p className="text-xs text-gray-500 font-medium">
                            Mostrando <span className="text-secondary font-bold">{partidos.length}</span> {`partido${partidos.length === 1 ? "" : "s"}`}
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                            {Array.from(partidosAgrupados, ([temporada, partidosTemporada]) => (
                                <Fragment key={temporada}>
                                    <div className="col-span-full flex items-center gap-4">
                                        <h3 className="font-display-xl text-xl uppercase tracking-tighter text-gray-400 whitespace-nowrap">
                                            Temporada {temporada}
                                        </h3>
                                        <div className="h-px w-full bg-outline-variant"></div>
                                    </div>
                                    {partidosTemporada.map(p => (
                                        <PartidoPreview key={p.id} partido={p} />
                                    ))}
                                </Fragment>
                            ))}
                        </div>

                        {partidosAgrupados.size === 0 && (
                            <div className="text-center py-xl bg-surface border border-dashed border-outline-variant rounded-3xl text-gray-500 italic" role="status">
                                No hay ningún partido registrado contra este equipo.
                            </div>
                        )}
                    </>
                )}

            </div>
        </>
    );
}