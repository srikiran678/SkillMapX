"""Supabase Storage helper with private local sandbox fallback for dev/test."""

from pathlib import Path

import httpx

from app.core.config import get_settings

LOCAL_STORAGE_ROOT = Path(__file__).resolve().parents[2] / ".local_storage"


class StorageService:
    """Stores and deletes private resume PDFs in Supabase Storage or isolated local folder."""

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def uses_supabase(self) -> bool:
        return bool(self.settings.SUPABASE_URL and self.settings.SUPABASE_SERVICE_ROLE_KEY)

    async def upload_pdf(self, storage_path: str, content: bytes) -> str:
        if self.uses_supabase:
            url = (
                f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/"
                f"{self.settings.SUPABASE_STORAGE_BUCKET}/{storage_path}"
            )
            headers = {
                "Authorization": f"Bearer {self.settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": self.settings.SUPABASE_SERVICE_ROLE_KEY,
                "Content-Type": "application/pdf",
                "x-upsert": "true",
            }
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(url, content=content, headers=headers)
                resp.raise_for_status()
            return storage_path

        if self.settings.APP_ENV == "production":
            raise RuntimeError("Supabase Storage credentials required in production")

        target = LOCAL_STORAGE_ROOT / storage_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        return storage_path

    async def download_pdf(self, storage_path: str) -> bytes | None:
        if self.uses_supabase:
            url = (
                f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/"
                f"{self.settings.SUPABASE_STORAGE_BUCKET}/{storage_path}"
            )
            headers = {
                "Authorization": f"Bearer {self.settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": self.settings.SUPABASE_SERVICE_ROLE_KEY,
            }
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.get(url, headers=headers)
                if resp.status_code == 404:
                    return None
                resp.raise_for_status()
                return resp.content

        target = LOCAL_STORAGE_ROOT / storage_path
        if not target.exists():
            return None
        return target.read_bytes()

    async def delete_pdf(self, storage_path: str) -> None:
        if self.uses_supabase:
            url = (
                f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/"
                f"{self.settings.SUPABASE_STORAGE_BUCKET}/{storage_path}"
            )
            headers = {
                "Authorization": f"Bearer {self.settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": self.settings.SUPABASE_SERVICE_ROLE_KEY,
            }
            async with httpx.AsyncClient(timeout=20.0) as client:
                await client.delete(url, headers=headers)
            return

        target = LOCAL_STORAGE_ROOT / storage_path
        if target.exists():
            target.unlink()
