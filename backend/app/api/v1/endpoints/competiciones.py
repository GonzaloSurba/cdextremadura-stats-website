# ExtremaduraStats
# Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
"""
Competiciones — CRUD completo.
GET  /competiciones          → lista (público)
GET  /competiciones/{id}     → detalle (público)
POST /competiciones          → crear (protegido)
PUT  /competiciones/{id}     → actualizar (protegido)
DELETE /competiciones/{id}   → eliminar (protegido)
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.core.deps import get_current_user_id
from app.core.updates import apply_updates
from app.db.session import get_db
from app.models.models import (
    Competicion,
    CompeticionTemporada,
    Temporada,
    TipoCompeticion,
)

from .temporadas import TemporadaOut

router = APIRouter()


class CompeticionBase(BaseModel):
    nombre: str = Field(max_length=255)
    pais: str = Field(max_length=100)
    tipo: TipoCompeticion
    oficial: bool = False


class CompeticionCreate(CompeticionBase):
    pass


class CompeticionUpdate(BaseModel):
    nombre: str | None = Field(default=None, max_length=255)
    pais: str | None = Field(default=None, max_length=100)
    tipo: TipoCompeticion | None = None
    oficial: bool | None = None


class CompeticionOut(CompeticionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class CompeticionTemporadaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str | None = None
    num_jornadas: int | None = None
    num_equipos: int | None = None
    grupo: int | None = None
    ascenso: bool | None = None
    descenso: bool | None = None
    puestos_ascenso_directo: int | None = None
    puestos_po_ascenso_campeones: int | None = None
    puestos_po_ascenso: int | None = None
    puestos_po_descenso: int | None = None
    puestos_descenso_directo: int | None = None
    competicion_rel: CompeticionOut | None = None
    temporada_rel: TemporadaOut | None = None


@router.get("/", response_model=list[CompeticionOut])
def list_competiciones(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    return db.query(Competicion).offset(skip).limit(limit).all()


@router.get("/temporadas", response_model=list[CompeticionTemporadaOut])
def list_competicion_temporada(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    resultados = (
        db.query(
            CompeticionTemporada,
            Competicion.nombre,
            Temporada.nombre,
        )
        .join(Competicion, CompeticionTemporada.competicion == Competicion.id)
        .join(Temporada, CompeticionTemporada.temporada == Temporada.id)
        .order_by(Temporada.fecha_fin)
        .offset(skip)
        .limit(limit)
        .all()
    )

    return [
        CompeticionTemporadaOut(
            id=ct.id,
            nombre=f"{comp_nombre} {temp_nombre}",
            num_jornadas=ct.num_jornadas,
            num_equipos=ct.num_equipos,
            ascenso=ct.ascenso,
            descenso=ct.descenso,
            puestos_ascenso_directo=ct.puestos_ascenso_directo,
            puestos_po_ascenso_campeones=ct.puestos_po_ascenso_campeones,
            puestos_po_ascenso=ct.puestos_po_ascenso,
            puestos_po_descenso=ct.puestos_po_descenso,
            puestos_descenso_directo=ct.puestos_descenso_directo,
            competicion_rel=CompeticionOut.model_validate(ct.competicion_rel),
            temporada_rel=TemporadaOut.model_validate(ct.temporada_rel),
        )
        for ct, comp_nombre, temp_nombre in resultados
    ]


@router.get("/{competicion_id}", response_model=CompeticionOut)
def get_competicion(competicion_id: int, db: Session = Depends(get_db)):
    competicion = db.get(Competicion, competicion_id)
    if not competicion:
        raise HTTPException(status_code=404, detail="Competición no encontrada")
    return competicion


@router.post("/", response_model=CompeticionOut, status_code=status.HTTP_201_CREATED)
def create_competicion(
    data: CompeticionCreate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    competicion = Competicion(**data.model_dump())
    db.add(competicion)
    db.commit()
    db.refresh(competicion)
    return competicion


@router.put("/{competicion_id}", response_model=CompeticionOut)
def update_competicion(
    competicion_id: int,
    data: CompeticionUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    competicion = db.get(Competicion, competicion_id)
    if not competicion:
        raise HTTPException(status_code=404, detail="Competición no encontrada")
    apply_updates(competicion, data)
    db.commit()
    db.refresh(competicion)
    return competicion


@router.delete("/{competicion_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_competicion(
    competicion_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    competicion = db.get(Competicion, competicion_id)
    if not competicion:
        raise HTTPException(status_code=404, detail="Competición no encontrada")
    db.delete(competicion)
    db.commit()
