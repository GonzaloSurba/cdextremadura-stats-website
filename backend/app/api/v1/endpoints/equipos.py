# ExtremaduraStats
# Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
"""
Equipos — CRUD completo.
GET  /equipos          → lista (público)
GET  /equipos/{id}     → detalle (público)
GET  /equipos/buscar   → detalle (público)
POST /equipos          → crear (protegido)
PUT  /equipos/{id}     → actualizar (protegido)
DELETE /equipos/{id}   → eliminar (protegido)
"""

import unicodedata
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field
from rapidfuzz import fuzz
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user_id
from app.core.updates import apply_updates
from app.db.session import get_db
from app.models.models import Equipo

router = APIRouter()

# ── Schemas ───────────────────────────────────────────────────────────────────


class EquipoBase(BaseModel):
    nombre: str = Field(max_length=255)
    abreviacion: str = Field(max_length=4)
    nombre_corto: str | None = Field(default=None, max_length=100)
    ruta_escudo: str | None = Field(default=None, max_length=255)
    localidad: str | None = Field(default=None, max_length=255)
    pais: str | None = Field(default=None, max_length=100)
    equipo_principal: bool = False
    estadio: str | None = Field(default=None, max_length=255)


class EquipoCreate(EquipoBase):
    pass


class EquipoUpdate(BaseModel):
    nombre: str | None = Field(default=None, max_length=255)
    abreviacion: str | None = Field(default=None, max_length=4)
    nombre_corto: str | None = Field(default=None, max_length=100)
    ruta_escudo: str | None = Field(default=None, max_length=255)
    localidad: str | None = Field(default=None, max_length=255)
    pais: str | None = Field(default=None, max_length=100)
    equipo_principal: bool | None = None
    estadio: str | None = Field(default=None, max_length=255)


class EquipoOut(EquipoBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


# ── Funciones ─────────────────────────────────────────────────────────────────


def normalizar(texto: str) -> str:
    """
    Pasa el nombre a minúsculas y quita las tildes.
    """
    sin_tildes = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore")
    return sin_tildes.decode().lower().strip()


def puntuar(consulta: str, equipo: Equipo) -> float:
    """
    Comprueba cuanto se parece el nombre de un equipo a lo escrito por el usuario
    y devuelve una puntuación. Mientras mayor sea el número, mayor es la coincidencia.
    Tiene en cuenta el nombre, la abreviación y el nombre corto del equipo.
    """
    if consulta == normalizar(equipo.abreviacion):
        return 100
    return max(
        fuzz.WRatio(consulta, normalizar(texto))
        for texto in (equipo.nombre, equipo.nombre_corto)
        if texto
    )


# ── Endpoints ─────────────────────────────────────────────────────────────────


@router.get("/", response_model=list[EquipoOut])
def list_equipos(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(Equipo).offset(skip).limit(limit).all()


@router.get("/buscar", response_model=list[EquipoOut] | None)
def buscar_equipos(
    nombre: Annotated[str, Query(min_length=2, max_length=100)],
    limite: Annotated[int, Query(ge=1, le=50)] = 5,
    excluir_equipo_principal: bool = True,
    db: Session = Depends(get_db)
):
    consulta = normalizar(nombre)
    if excluir_equipo_principal:
        puntuados = [(puntuar(consulta, e), e) for e in db.scalars(select(Equipo).where(Equipo.equipo_principal.is_(False)))]
    else:
        puntuados = [(puntuar(consulta, e), e) for e in db.scalars(select(Equipo))]
    mejores = sorted(
        (p for p in puntuados if p[0] >= 70), # Umbral de coincidencia, debe ser 70 o superior
        key=lambda p: p[0],
        reverse=True,
    )

    return [equipo for _, equipo in mejores[:limite]] or None


@router.get("/{equipo_id}", response_model=EquipoOut)
def get_equipo(equipo_id: int, db: Session = Depends(get_db)):
    equipo = db.get(Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    return equipo


@router.post("/", response_model=EquipoOut, status_code=status.HTTP_201_CREATED)
def create_equipo(
    data: EquipoCreate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    equipo = Equipo(**data.model_dump())
    db.add(equipo)
    db.commit()
    db.refresh(equipo)
    return equipo


@router.put("/{equipo_id}", response_model=EquipoOut)
def update_equipo(
    equipo_id: int,
    data: EquipoUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user_id),
):
    equipo = db.get(Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    apply_updates(equipo, data)
    db.commit()
    db.refresh(equipo)
    return equipo


@router.delete("/{equipo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_equipo(
    equipo_id: int, db: Session = Depends(get_db), _: str = Depends(get_current_user_id)
):
    equipo = db.get(Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    db.delete(equipo)
    db.commit()
