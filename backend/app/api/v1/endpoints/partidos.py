# ExtremaduraStats
# Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
"""
Partidos — CRUD completo.
GET  /partidos                       → lista (público)
GET  /partidos/{id}                  → detalle (público)
POST /partidos                       → crear (protegido)
PUT  /partidos/{id}                  → actualizar (protegido)
DELETE /partidos/{id}                → eliminar (protegido)
"""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, computed_field
from sqlalchemy import and_, extract, or_
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user_id
from app.core.updates import apply_updates
from app.db.session import get_db
from app.models.models import (
    Alineacion,
    CompeticionTemporada,
    Equipo,
    EstadoPartido,
    GolPartido,
    JugadorTemporada,
    Partido,
    PenaltiTanda,
    TarjetaPartido,
)

from .alineaciones import AlineacionOut
from .competiciones import CompeticionTemporadaOut
from .entrenadores import EntrenadorOut
from .equipos import EquipoOut
from .goles import GolOut
from .penaltis import PenaltiOut
from .tarjetas import TarjetaOut

router = APIRouter()


class PartidoBase(BaseModel):
    equipo_local: int
    equipo_visitante: int
    goles_local: int = 0
    goles_visitante: int = 0
    fecha: datetime
    competicion_temporada: int
    jornada: int | None = None
    estadio: str | None = Field(default=None, max_length=255)
    estado: EstadoPartido = EstadoPartido.programado
    prorroga: bool = False
    entrenador_local: int | None = None
    entrenador_visitante: int | None = None
    penaltis_local: int | None = None
    penaltis_visitantes: int | None = None


class PartidoCreate(PartidoBase):
    pass


class PartidoUpdate(BaseModel):
    equipo_local: int | None = None
    equipo_visitante: int | None = None
    goles_local: int | None = None
    goles_visitante: int | None = None
    fecha: datetime | None = None
    competicion_temporada: int | None = None
    jornada: int | None = None
    estadio: str | None = Field(default=None, max_length=255)
    estado: EstadoPartido | None = None
    prorroga: bool | None = None
    entrenador_local: int | None = None
    entrenador_visitante: int | None = None
    penaltis_local: int | None = None
    penaltis_visitantes: int | None = None

class PartidoPreviewOut(PartidoBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    equipo_local_rel: EquipoOut | None = None
    equipo_visitante_rel: EquipoOut | None = None
    entrenador_local_rel: EntrenadorOut | None = None
    entrenador_visitante_rel: EntrenadorOut | None = None
    competicion_temporada_rel: CompeticionTemporadaOut | None = None

    @computed_field  # type: ignore[prop-decorator]
    @property
    def competicion(self) -> str | None:
        rel = self.competicion_temporada_rel
        if rel and rel.competicion_rel:
            return rel.competicion_rel.nombre
        return None

class PartidoOut(PartidoBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    alineaciones: list[AlineacionOut] = []
    goles: list[GolOut] = []
    tarjetas: list[TarjetaOut] = []
    equipo_local_rel: EquipoOut | None = None
    equipo_visitante_rel: EquipoOut | None = None
    entrenador_local_rel: EntrenadorOut | None = None
    entrenador_visitante_rel: EntrenadorOut | None = None
    competicion_temporada_rel: CompeticionTemporadaOut | None = None
    tanda_penaltis: list[PenaltiOut] = []

    @computed_field  # type: ignore[prop-decorator]
    @property
    def competicion(self) -> str | None:
        rel = self.competicion_temporada_rel
        if rel and rel.competicion_rel:
            return rel.competicion_rel.nombre
        return None


@router.get("/", response_model=list[PartidoOut])
def list_partidos(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    return db.query(Partido).offset(skip).limit(limit).all()


@router.get("/{partido_id}", response_model=PartidoOut)
def get_partido(partido_id: int, db: Session = Depends(get_db)):
    # partido = db.get(Partido, partido_id)
    partido = (
        db.query(Partido)
        .options(
            joinedload(Partido.alineaciones).joinedload(Alineacion.jugador_rel),
            joinedload(Partido.goles).joinedload(GolPartido.anotador_rel),
            joinedload(Partido.goles).joinedload(GolPartido.asistente_rel),
            joinedload(Partido.tarjetas).joinedload(TarjetaPartido.jugador_rel),
            joinedload(Partido.equipo_local_rel),
            joinedload(Partido.equipo_visitante_rel),
            joinedload(Partido.entrenador_local_rel),
            joinedload(Partido.entrenador_visitante_rel),
            joinedload(Partido.competicion_temporada_rel).joinedload(
                CompeticionTemporada.competicion_rel
            ),
            joinedload(Partido.tanda_penaltis).joinedload(PenaltiTanda.jugador_rel),
        )
        .filter(Partido.id == partido_id)
        .first()
    )

    if not partido:
        raise HTTPException(status_code=404, detail="Partido no encontrado")

    temporada_id = partido.competicion_temporada_rel.temporada
    dorsales = {
        jt.jugador: jt.dorsal
        for jt in db.query(JugadorTemporada)
        .filter(JugadorTemporada.temporada == temporada_id)
        .all()
    }
    partido_data = PartidoOut.model_validate(partido)
    for a in partido_data.alineaciones:
        a.dorsal = dorsales.get(a.jugador)

    return partido_data


@router.get("/temporada/{competicion_temporada_id}", response_model=list[PartidoOut])
def get_partidos_temporada(
    competicion_temporada_id: int, db: Session = Depends(get_db)
):
    partidos = db.query(Partido).filter(
        Partido.competicion_temporada == competicion_temporada_id
    )
    if not partidos:
        raise HTTPException(status_code=404, detail="Partido no encontrado")
    return partidos


@router.get("/efemerides/hoy", response_model=list[PartidoOut])
def obtener_partidos_hoy_historicos(db: Session = Depends(get_db)):
    """
    Devuelve todos los partidos jugados un día como hoy (mismo día y mes)
    en los que haya participado el equipo principal a lo largo de la historia.
    """
    hoy = datetime.now()
    dia_actual = hoy.day
    mes_actual = hoy.month

    # 1. Obtenemos el ID del equipo principal (C. D. Extremadura)
    equipo_principal = db.query(Equipo).filter(Equipo.equipo_principal).first()

    if not equipo_principal:
        raise HTTPException(
            status_code=404,
            detail="No se ha configurado ningún equipo como 'equipo_principal' en la base de datos.",
        )

    # 2. Buscamos los partidos filtrando por día, mes y participación del equipo
    partidos = (
        db.query(Partido)
        # Cargamos las relaciones necesarias para el frontend de golpe (evita N+1 queries)
        .options(
            joinedload(Partido.equipo_local_rel),
            joinedload(Partido.equipo_visitante_rel),
            joinedload(Partido.competicion_temporada_rel),
        )
        .filter(
            # Filtrado de efemérides (mismo día y mes prescindiendo del año)
            extract("day", Partido.fecha) == dia_actual,
            extract("month", Partido.fecha) == mes_actual,
            # El equipo principal debe ser el local O el visitante
            or_(
                Partido.equipo_local == equipo_principal.id,
                Partido.equipo_visitante == equipo_principal.id,
            ),
        )
        # Opcional: Ordenamos del más reciente al más antiguo
        .order_by(Partido.fecha.desc())
        .all()
    )

    return partidos

@router.get("/rivales/{id_equipo_rival}", response_model=list[PartidoPreviewOut])
def obtener_partidos_contra_rival(id_equipo_rival: int, db: Session = Depends(get_db)):
    """
    Devuelve todos los partidos jugados contra un mismo rival.
    """
    # 1. Obtenemos el ID del equipo principal
    equipo_principal = db.query(Equipo).filter(Equipo.equipo_principal).first()

    if not equipo_principal:
        raise HTTPException(
            status_code=404,
            detail="No se ha configurado ningún equipo como 'equipo_principal' en la base de datos.",
        )

    # 2. Buscamos los partidos filtrando por los equipos
    partidos = (
        db.query(Partido)
        .options(
            joinedload(Partido.equipo_local_rel),
            joinedload(Partido.equipo_visitante_rel),
            joinedload(Partido.competicion_temporada_rel),
        )
        .filter(
            # Filtrado equipo principal y rival elegido
            or_(
                and_(
                    Partido.equipo_local == equipo_principal.id,
                    Partido.equipo_visitante == id_equipo_rival,
                ),
                and_(
                    Partido.equipo_visitante == equipo_principal.id,
                    Partido.equipo_local == id_equipo_rival,
                ),
            ),
        )
        # Ordenamos del más reciente al más antiguo
        .order_by(Partido.fecha.desc())
        .all()
    )

    return partidos

@router.post("/", response_model=PartidoOut, status_code=status.HTTP_201_CREATED)
def create_partido(
    data: PartidoCreate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    if data.equipo_local == data.equipo_visitante:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="'equipo_local' y 'equipo_visitante' no pueden ser el mismo",
        )

    partido = Partido(**data.model_dump())
    db.add(partido)
    db.commit()
    db.refresh(partido)
    return partido


@router.put("/{partido_id}", response_model=PartidoOut)
def update_partido(
    partido_id: int,
    data: PartidoUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    partido = db.get(Partido, partido_id)
    if not partido:
        raise HTTPException(status_code=404, detail="Partido no encontrado")

    changes = data.model_dump(exclude_unset=True)
    local = changes.get("equipo_local", partido.equipo_local)
    visitante = changes.get("equipo_visitante", partido.equipo_visitante)

    if local == visitante:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="'equipo_local' y 'equipo_visitante' no pueden ser el mismo",
        )

    apply_updates(partido, data)
    db.commit()
    db.refresh(partido)
    return partido


@router.delete("/{partido_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_partido(
    partido_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    partido = db.get(Partido, partido_id)
    if not partido:
        raise HTTPException(status_code=404, detail="Partido no encontrado")
    db.delete(partido)
    db.commit()
