"""Phase 1 public HTTP API (Epic 13): explicit paths for guest booking + calendar export."""

from fastapi import params

segment = "public"

dependencies: tuple[params.Depends, ...] = ()