"""Opening and downloading one learning material (instructors and enrolled students)."""

from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Response

from app.api.deps import CurrentUser, DbSession
from app.schemas.course import MaterialDetailOut
from app.services.access_service import readable_material
from app.services.course_service import material_to_dict
from app.services.file_service import content_type_for

router = APIRouter(prefix="/materials", tags=["Learning materials"])


@router.get("/{material_id}", response_model=MaterialDetailOut)
def open_material(material_id: int, user: CurrentUser, db: DbSession):
    material = readable_material(db, user, material_id)
    text = material.text_content if material.kind == "note" else None
    return material_to_dict(material) | {"text_content": text}


@router.get("/{material_id}/download")
def download_material(material_id: int, user: CurrentUser, db: DbSession):
    material = readable_material(db, user, material_id)
    if material.kind != "file":
        raise HTTPException(400, "This material has no file to download.")
    return Response(
        content=material.file_data,
        media_type=content_type_for(material.file_name),
        # "attachment" makes the browser save the file instead of running it.
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(material.file_name, safe='')}"},
    )
