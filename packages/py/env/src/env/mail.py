"""Optional SMTP transport for installations without a logged-in gog CLI."""

from env._base import BaseEnv


class Env(BaseEnv):
    gmail_api_enabled: bool = False
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_from: str = ""
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_implicit_tls: bool = False


env = Env()
