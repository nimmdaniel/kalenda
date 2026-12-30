import { useCallback, useEffect, useState } from "react";

import { useAuth } from "../../auth/AuthProvider";
import {
  createAuthUserRecord,
  deleteAuthUserRecord,
  updateAuthUserRole,
} from "../../auth/session";
import {
  addInvitedMember,
  countActiveMembers,
  ensureMemberFromSession,
  loadMembers,
  removeMember,
  updateMember,
} from "./store";
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type TeamMember,
  type UserRole,
} from "./types";

export function TeamPage() {
  const { user, refresh } = useAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteHint, setInviteHint] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (!user) return;
    setMembers(ensureMemberFromSession(user));
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!user) {
    return <p className="kalenda-muted">Lade Team …</p>;
  }

  const isAdmin = user.role === "admin";
  const onlySelf = countActiveMembers() <= 1;

  function onRoleChange(id: string, role: UserRole) {
    setError(null);
    if (!isAdmin) return;
    updateMember(id, { role });
    updateAuthUserRole(id, role);
    reload();
    refresh();
  }

  function onDisable(id: string) {
    setError(null);
    const r = updateMember(id, { status: "disabled" });
    setMembers(r);
  }

  function onActivate(id: string) {
    setMembers(updateMember(id, { status: "active" }));
  }

  function onRemove(id: string) {
    setError(null);
    const res = removeMember(id, user!.id);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    try {
      deleteAuthUserRecord(id);
    } catch {
      /* ignore */
    }
    reload();
  }

  return (
    <div className="kalenda-stack">
      <header
        className="kalenda-row"
        style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}
      >
        <div className="kalenda-stack-sm">
          <h1 className="kalenda-headline">Team</h1>
          <p className="kalenda-muted">
            Multi-User Light — Admin verwaltet Nutzer, Host sieht nur eigene Daten. Kein Seat-Billing;
            Persistenz Mock/localStorage.
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            className="kalenda-btn kalenda-btn-primary"
            onClick={() => {
              setInviteHint(null);
              setError(null);
              setModalOpen(true);
            }}
          >
            + Add User
          </button>
        ) : null}
      </header>

      {!isAdmin ? (
        <p className="kalenda-conflict-banner" role="status">
          Du bist Host — Nutzerverwaltung ist Admin-only. Deine Event Types und Buchungen bleiben
          getrennt.
        </p>
      ) : null}

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      {inviteHint ? (
        <p className="kalenda-status kalenda-status-ok" role="status">
          {inviteHint}
        </p>
      ) : null}

      {onlySelf ? (
        <div className="kalenda-panel-muted kalenda-stack" role="status">
          <h2 className="kalenda-title">Nur du bist im Team</h2>
          <p className="kalenda-muted">
            Lade weitere Hosts ein — sie sehen nur eigene Event Types, Buchungen und Kalender.
            {isAdmin ? " Nutze „+ Add User“." : ""}
          </p>
          {isAdmin ? (
            <button
              type="button"
              className="kalenda-btn kalenda-btn-primary"
              onClick={() => setModalOpen(true)}
            >
              + Add User
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="kalenda-table-wrap">
        <table className="kalenda-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>E-Mail</th>
              <th>Rolle</th>
              <th>Status</th>
              {isAdmin ? <th>Aktionen</th> : null}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>
                  {m.name}
                  {m.id === user.id ? (
                    <span className="kalenda-muted"> (du)</span>
                  ) : null}
                </td>
                <td>{m.email}</td>
                <td>
                  <span className="kalenda-status">{ROLE_LABELS[m.role]}</span>
                </td>
                <td>
                  <span
                    className={
                      m.status === "active"
                        ? "kalenda-status kalenda-status-ok"
                        : m.status === "invited"
                          ? "kalenda-status kalenda-status-warn"
                          : "kalenda-status"
                    }
                  >
                    {STATUS_LABELS[m.status]}
                  </span>
                </td>
                {isAdmin ? (
                  <td>
                    <div className="kalenda-row" style={{ flexWrap: "wrap", gap: "0.35rem" }}>
                      <select
                        className="kalenda-input"
                        aria-label={`Rolle für ${m.name}`}
                        value={m.role}
                        disabled={m.id === user.id && m.role === "admin"}
                        onChange={(e) => onRoleChange(m.id, e.target.value as UserRole)}
                        style={{ maxWidth: "7rem" }}
                      >
                        <option value="admin">Admin</option>
                        <option value="host">Host</option>
                      </select>
                      {m.status === "disabled" ? (
                        <button
                          type="button"
                          className="kalenda-btn kalenda-btn-secondary"
                          onClick={() => onActivate(m.id)}
                        >
                          Aktivieren
                        </button>
                      ) : m.id !== user.id ? (
                        <button
                          type="button"
                          className="kalenda-btn kalenda-btn-secondary"
                          onClick={() => onDisable(m.id)}
                        >
                          Deaktivieren
                        </button>
                      ) : null}
                      {m.id !== user.id ? (
                        <button
                          type="button"
                          className="kalenda-btn kalenda-btn-danger"
                          onClick={() => onRemove(m.id)}
                        >
                          Entfernen
                        </button>
                      ) : null}
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen ? (
        <AddUserModal
          onClose={() => setModalOpen(false)}
          onCreated={(hint) => {
            setModalOpen(false);
            setInviteHint(hint);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

function AddUserModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (hint: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("host");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const result = addInvitedMember(
      { name, email, role },
      (u) => {
        createAuthUserRecord(u);
      },
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCreated(
      `Eingeladen: ${result.member.email} — Anmeldung mit temporärem Passwort „${result.tempPassword}“ (Mock, keine E-Mail).`,
    );
  }

  return (
    <div className="kalenda-modal-root" role="presentation">
      <button
        type="button"
        className="kalenda-modal-backdrop"
        aria-label="Dialog schließen"
        onClick={onClose}
      />
      <div
        className="kalenda-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-user-title"
      >
        <h2 id="add-user-title" className="kalenda-title">
          Nutzer einladen
        </h2>
        <p className="kalenda-muted">
          Der Nutzer kann sich mit dieser E-Mail anmelden (Auth-Flow später). Vorerst Mock-Passwort.
        </p>
        {error ? (
          <p className="kalenda-error" role="alert">
            {error}
          </p>
        ) : null}
        <form className="kalenda-stack" onSubmit={submit}>
          <label className="kalenda-label" htmlFor="tu-name">
            Name
          </label>
          <input
            id="tu-name"
            className="kalenda-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <label className="kalenda-label" htmlFor="tu-email">
            E-Mail
          </label>
          <input
            id="tu-email"
            className="kalenda-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label className="kalenda-label" htmlFor="tu-role">
            Rolle
          </label>
          <select
            id="tu-role"
            className="kalenda-input"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
          >
            <option value="host">Host</option>
            <option value="admin">Admin</option>
          </select>
          <div className="kalenda-row" style={{ justifyContent: "flex-end", gap: "0.5rem" }}>
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onClose}>
              Abbrechen
            </button>
            <button type="submit" className="kalenda-btn kalenda-btn-primary">
              Einladen
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
