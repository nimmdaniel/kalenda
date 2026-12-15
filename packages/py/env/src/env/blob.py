"""Vercel Blob token for branding logo uploads (optional)."""

from env._base import BaseEnv


class Env(BaseEnv):
    blob_read_write_token: str = ""


env = Env()